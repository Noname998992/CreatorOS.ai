export function downloadTextFile(filename, text, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
  return true;
}

export function formatScriptAsText(script) {
  if (!script) return '';
  const points = Array.isArray(script.supportingPoints)
    ? script.supportingPoints.map((p, i) => `  ${i + 1}. ${p}`).join('\n')
    : '';
  return [
    `TITLE: ${script.title || 'Untitled Script'}`,
    '',
    '1. OPENING HOOK',
    script.hook || '',
    '',
    '2. INTRODUCTION',
    script.intro || '',
    '',
    '3. MAIN CONTENT',
    script.mainContent || '',
    '',
    '4. SUPPORTING POINTS',
    points,
    '',
    '5. TRANSITIONS',
    script.transitions || '',
    '',
    '6. CALL TO ACTION',
    script.cta || '',
    '',
    '7. ENDING',
    script.ending || '',
  ].join('\n');
}
