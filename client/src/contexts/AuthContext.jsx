import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../services/firebase';
import { api, getStoredLocalToken, setStoredLocalToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState(isFirebaseConfigured ? 'firebase' : 'local');
  const [backendStatus, setBackendStatus] = useState(null);

  const syncFirebaseProfile = useCallback(async (firebaseUser) => {
    if (!firebaseUser) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }

    try {
      const tokenResult = await firebaseUser.getIdTokenResult();
      const claimAdmin = Boolean(
        tokenResult.claims?.role === 'admin' || tokenResult.claims?.admin === true
      );
      setIsAdmin(claimAdmin);
    } catch {
      setIsAdmin(false);
    }

    try {
      const res = await api.getMe();
      if (res?.data) {
        setProfile(res.data);
        setIsAdmin(Boolean(res.data.isAdmin));
        return;
      }
    } catch {
      // Fallback to Firestore profile read when backend Admin SDK is unconfigured
    }

    if (db) {
      try {
        const ref = doc(db, 'users', firebaseUser.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          setProfile({ id: snap.id, ...snap.data() });
        } else {
          const base = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Creator',
            photoURL: firebaseUser.photoURL || '',
            niche: '',
            bio: '',
            role: 'user',
            status: 'active',
            preferences: {
              theme: 'dark',
              language: 'English',
              defaultPlatform: 'Instagram',
              defaultTone: 'Casual',
            },
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(ref, base);
          setProfile(base);
        }
      } catch {
        setProfile({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || 'Creator',
        });
      }
    }
  }, []);

  const restoreLocalSession = useCallback(async () => {
    const token = getStoredLocalToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      return;
    }
    try {
      const res = await api.getMe();
      if (res?.data) {
        setUser({
          uid: res.data.uid,
          email: res.data.email,
          displayName: res.data.displayName,
          photoURL: res.data.photoURL,
        });
        setProfile(res.data);
        setIsAdmin(Boolean(res.data.isAdmin));
      }
    } catch {
      setStoredLocalToken(null);
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let firebaseUnsub = null;

    async function bootstrap() {
      let detectedMode = isFirebaseConfigured ? 'firebase' : 'local';
      let backendFirebaseReady = false;
      try {
        const health = await api.getHealth();
        if (!active) return;
        setBackendStatus(health);
        backendFirebaseReady = health?.integrations?.firebaseAdmin === true;
        if (health?.authMode === 'firebase' || health?.authMode === 'local') {
          detectedMode = health.authMode;
        }
      } catch {
        if (!active) return;
        setBackendStatus({ status: 'unreachable', integrations: {} });
      }

      if (!active) return;
      setAuthMode(detectedMode);

      if (detectedMode === 'firebase') {
        if (isFirebaseConfigured && auth && backendFirebaseReady) {
          firebaseUnsub = onAuthStateChanged(auth, async (firebaseUser) => {
            if (!active) return;
            setUser(firebaseUser);
            if (firebaseUser) {
              await syncFirebaseProfile(firebaseUser);
            } else {
              setProfile(null);
              setIsAdmin(false);
            }
            setLoading(false);
          });
        } else {
          setLoading(false);
        }
      } else {
        await restoreLocalSession();
        if (active) setLoading(false);
      }
    }

    bootstrap();

    return () => {
      active = false;
      if (firebaseUnsub) firebaseUnsub();
    };
  }, [syncFirebaseProfile, restoreLocalSession]);

  const register = async ({ name, email, password }) => {
    if (authMode === 'local') {
      const res = await api.localRegister({ name, email, password });
      const { token, user: localUser } = res.data;
      setStoredLocalToken(token);
      setUser({
        uid: localUser.uid,
        email: localUser.email,
        displayName: localUser.displayName,
        photoURL: localUser.photoURL,
      });
      setProfile(localUser);
      setIsAdmin(Boolean(localUser.isAdmin));
      return localUser;
    }

    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured yet.');
    }
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    try {
      if (name) {
        await updateProfile(cred.user, { displayName: name });
      }
      await sendEmailVerification(cred.user).catch(() => {});
      if (db) {
        await setDoc(
          doc(db, 'users', cred.user.uid),
          {
            uid: cred.user.uid,
            email: cred.user.email,
            displayName: name || email.split('@')[0],
            photoURL: '',
            niche: '',
            bio: '',
            role: 'user',
            status: 'active',
            preferences: {
              theme: 'dark',
              language: 'English',
              defaultPlatform: 'Instagram',
              defaultTone: 'Casual',
              notificationsEnabled: true,
            },
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      await syncFirebaseProfile(cred.user);
    } catch (error) {
      const setupError = new Error(
        'Your Firebase account was created, but workspace setup failed. Enable the Cloud Firestore API and create a Firestore database for this Firebase project, then sign in with this account.'
      );
      setupError.code = 'auth/profile-setup-failed';
      setupError.cause = error;
      throw setupError;
    }
    return cred.user;
  };

  const login = async ({ email, password }) => {
    if (authMode === 'local') {
      const res = await api.localLogin({ email, password });
      const { token, user: localUser } = res.data;
      setStoredLocalToken(token);
      setUser({
        uid: localUser.uid,
        email: localUser.email,
        displayName: localUser.displayName,
        photoURL: localUser.photoURL,
      });
      setProfile(localUser);
      setIsAdmin(Boolean(localUser.isAdmin));
      return localUser;
    }

    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured yet.');
    }
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await syncFirebaseProfile(cred.user);
    return cred.user;
  };

  const logout = async () => {
    if (authMode === 'local') {
      await api.localLogout().catch(() => {});
      setStoredLocalToken(null);
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      return;
    }
    if (auth) await signOut(auth);
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
  };

  const resetPassword = async (email) => {
    if (authMode === 'local') {
      throw new Error(
        'In Local SQLite mode, ask the administrator to reset your password (or run npm run admin:setup for the admin account).'
      );
    }
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured yet.');
    }
    await sendPasswordResetEmail(auth, email);
  };

  const changePassword = async (currentPassword, newPassword) => {
    if (authMode === 'local') {
      const res = await api.localChangePassword({ currentPassword, newPassword });
      if (res.data?.token) setStoredLocalToken(res.data.token);
      return;
    }
    if (!auth?.currentUser?.email) throw new Error('No active authenticated user.');
    const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
    await reauthenticateWithCredential(auth.currentUser, credential);
    await updatePassword(auth.currentUser, newPassword);
  };

  const refreshProfile = () =>
    authMode === 'local' ? restoreLocalSession() : syncFirebaseProfile(user);

  const authReady =
    authMode === 'local' ||
    (isFirebaseConfigured &&
      Boolean(auth) &&
      backendStatus?.integrations?.firebaseAdmin === true);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        loading,
        authMode,
        authReady,
        isFirebaseConfigured,
        backendStatus,
        register,
        login,
        logout,
        resetPassword,
        changePassword,
        refreshProfile,
        setProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
