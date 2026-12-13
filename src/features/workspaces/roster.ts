type RosterRow = { ref: string; name: string; grade: string; email: string };

export function parseRosterCsv(source: string): RosterRow[] {
  if (source.length > 100_000) throw new Error('Use a CSV under 100 KB.');
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  const input = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '"') {
      if (quoted && input[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (char === ',' || char === '\n')) {
      row.push(value.trim());
      value = '';
      if (char === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else value += char;
  }
  if (quoted) throw new Error('Close the quoted CSV field.');
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  if (rows[0]?.join(',').toLowerCase() !== 'ref,name,grade,email') {
    throw new Error('Use the header ref,name,grade,email.');
  }
  const body = rows.slice(1);
  if (body.length < 1 || body.length > 100) throw new Error('Import between 1 and 100 learners at a time.');
  const seen = new Set<string>();
  return body.map(([ref, name, grade, email, ...extra], index) => {
    if (!ref || !name || !grade || !email || extra.length || seen.has(ref)
      || ref.length > 100 || name.length > 100 || grade.length > 80 || email.length > 254
      || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      throw new Error(`Check the learner details and unique reference on row ${index + 2}.`);
    }
    seen.add(ref);
    return { ref, name, grade, email: email.toLowerCase() };
  });
}
