import PDFDocument from 'pdfkit';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeDoc } from '../utils/sanitize.js';
import { requireDb } from '../services/firestoreService.js';

async function gatherReportData(uid, rangeDays = 30) {
  const db = requireDb();
  const since = new Date();
  since.setDate(since.getDate() - rangeDays);
  const sinceIso = since.toISOString();

  const [userSnap, genSnap, draftSnap, projectSnap, calSnap] = await Promise.all([
    db.collection('users').doc(uid).get(),
    db.collection('generatedContent').where('userId', '==', uid).orderBy('createdAt', 'desc').limit(300).get(),
    db.collection('drafts').where('userId', '==', uid).orderBy('updatedAt', 'desc').limit(300).get(),
    db.collection('projects').where('memberIds', 'array-contains', uid).orderBy('updatedAt', 'desc').limit(100).get(),
    db.collection('contentCalendar').where('userId', '==', uid).orderBy('scheduledAt', 'asc').limit(200).get(),
  ]);

  const allGenerations = genSnap.docs.map(serializeDoc);
  const generations = allGenerations.filter((g) => !g.createdAt || g.createdAt >= sinceIso);
  const drafts = draftSnap.docs.map(serializeDoc);
  const projects = projectSnap.docs.map(serializeDoc);
  const calendar = calSnap.docs.map(serializeDoc);

  const byTool = {};
  const byDayMap = {};
  for (let i = Math.min(rangeDays, 14) - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    byDayMap[key] = { date: key, label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), generations: 0 };
  }

  for (const g of generations) {
    const tool = g.toolType || 'other';
    byTool[tool] = (byTool[tool] || 0) + 1;
    const dayKey = g.createdAt?.slice(0, 10);
    if (dayKey && byDayMap[dayKey]) {
      byDayMap[dayKey].generations += 1;
    }
  }

  const projectStatusMap = {};
  for (const p of projects) {
    const s = p.status || 'Planning';
    projectStatusMap[s] = (projectStatusMap[s] || 0) + 1;
  }

  const draftTypeMap = {};
  for (const d of drafts) {
    const t = d.type || 'other';
    draftTypeMap[t] = (draftTypeMap[t] || 0) + 1;
  }

  const completedProjects = projects.filter((p) => p.status === 'Completed').length;

  return {
    generatedAt: new Date().toISOString(),
    rangeDays,
    profile: userSnap.exists ? { displayName: userSnap.data().displayName, email: userSnap.data().email, niche: userSnap.data().niche } : {},
    summary: {
      totalGenerations: allGenerations.length,
      periodGenerations: generations.length,
      totalDrafts: drafts.length,
      totalProjects: projects.length,
      completedProjects,
      completionRate: projects.length > 0 ? Math.round((completedProjects / projects.length) * 100) : 0,
      scheduledItems: calendar.filter((c) => c.status !== 'Published').length,
      publishedMarkedItems: calendar.filter((c) => c.status === 'Published').length,
    },
    toolUsage: Object.entries(byTool).map(([name, count]) => ({ name, count })),
    draftDistribution: Object.entries(draftTypeMap).map(([name, value]) => ({ name, value })),
    projectStatuses: Object.entries(projectStatusMap).map(([name, value]) => ({ name, value })),
    activitySeries: Object.values(byDayMap),
    disclaimer:
      'These metrics reflect internal CreatorOS.ai workspace usage only. External Instagram/YouTube performance metrics require authorized platform API connections.',
  };
}

export async function getReportAnalytics(req, res, next) {
  try {
    const rangeDays = Math.max(7, Math.min(365, Number(req.query.days) || 30));
    const report = await gatherReportData(req.user.uid, rangeDays);
    return sendSuccess(res, report);
  } catch (error) {
    return next(error);
  }
}

export async function exportReportPdf(req, res, next) {
  try {
    const rangeDays = Math.max(7, Math.min(365, Number(req.query.days) || 30));
    const report = await gatherReportData(req.user.uid, rangeDays);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="CreatorOS-Report-${new Date().toISOString().slice(0, 10)}.pdf"`
    );

    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    doc.pipe(res);

    // Header
    doc.rect(0, 0, doc.page.width, 92).fill('#050505');
    doc.fillColor('#E50914').fontSize(22).font('Helvetica-Bold').text('CreatorOS.ai', 48, 28);
    doc.fillColor('#FFFFFF').fontSize(12).font('Helvetica').text('Creator Productivity & Workspace Report', 48, 56);
    doc.fillColor('#A1A1AA').fontSize(9).text(`Period: Last ${rangeDays} days | Generated: ${report.generatedAt.slice(0, 10)}`, 340, 36, { align: 'right', width: 205 });

    doc.moveDown(4);
    doc.fillColor('#111111').fontSize(14).font('Helvetica-Bold').text('Creator Profile', 48, 118);
    doc.fontSize(10).font('Helvetica').fillColor('#333333');
    doc.text(`Name: ${report.profile.displayName || 'Creator'}`);
    doc.text(`Email: ${report.profile.email || req.user.email || '-'}`);
    doc.text(`Niche: ${report.profile.niche || 'Not specified'}`);

    doc.moveDown(1.5);
    doc.fillColor('#111111').fontSize(14).font('Helvetica-Bold').text('Workspace Summary');
    doc.moveDown(0.5);
    const stats = [
      ['Total AI Generations', report.summary.totalGenerations],
      [`Generations (Last ${rangeDays}d)`, report.summary.periodGenerations],
      ['Total Saved Drafts', report.summary.totalDrafts],
      ['Total Projects', report.summary.totalProjects],
      ['Completed Projects', `${report.summary.completedProjects} (${report.summary.completionRate}%)`],
      ['Scheduled Calendar Items', report.summary.scheduledItems],
    ];
    stats.forEach(([label, value]) => {
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#111111').text(`${label}: `, { continued: true });
      doc.font('Helvetica').fillColor('#E50914').text(String(value));
    });

    doc.moveDown(1.5);
    doc.fillColor('#111111').fontSize(14).font('Helvetica-Bold').text('AI Tool Usage Breakdown');
    doc.moveDown(0.5);
    if (report.toolUsage.length === 0) {
      doc.fontSize(10).font('Helvetica').fillColor('#666666').text('No AI generations recorded in this period.');
    } else {
      report.toolUsage.forEach((item) => {
        doc.fontSize(10).font('Helvetica').fillColor('#333333').text(`• ${item.name.toUpperCase()}: ${item.count} generation(s)`);
      });
    }

    doc.moveDown(1.5);
    doc.fillColor('#111111').fontSize(14).font('Helvetica-Bold').text('Project Status Summary');
    doc.moveDown(0.5);
    if (report.projectStatuses.length === 0) {
      doc.fontSize(10).font('Helvetica').fillColor('#666666').text('No projects created yet.');
    } else {
      report.projectStatuses.forEach((item) => {
        doc.fontSize(10).font('Helvetica').fillColor('#333333').text(`• ${item.name}: ${item.value} project(s)`);
      });
    }

    doc.moveDown(2);
    doc.fontSize(8).font('Helvetica-Oblique').fillColor('#666666').text(`Note: ${report.disclaimer}`, { width: 500 });

    doc.end();
  } catch (error) {
    return next(error);
  }
}
