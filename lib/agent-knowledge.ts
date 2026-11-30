export const knowledgeLabels = ['Customer-facing product information','Offer details / conditions','Exchange / trade-in policy','Warranty information','Return / replacement policy','Delivery / installation','Customer questions the agent can answer','Agent guidance / important notes'] as const;
export function validateKnowledge(value: unknown): Record<string,string> {
  if (value === undefined || value === null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('Product knowledge must be an object.');
  const result: Record<string,string> = {};
  for (const [key,text] of Object.entries(value)) {
    if (!(knowledgeLabels as readonly string[]).includes(key) || typeof text !== 'string' || text.length > 4000) throw new Error('Check product policy fields (up to 4,000 characters each).');
    if (text.trim()) result[key] = text.trim();
  }
  return result;
}
export function readKnowledge(value: string | undefined) { try { return validateKnowledge(JSON.parse(value || '{}')); } catch { return {}; } }
export function knowledgeFromRow(headers: unknown[], row: unknown[]) {
  const normalized = (v:unknown) => String(v??'').toLowerCase().replace(/[^a-z0-9]/g,'');
  return Object.fromEntries(knowledgeLabels.flatMap(label => {
    const index = headers.findIndex(h => normalized(h) === normalized(label));
    return index >= 0 && String(row[index]??'').trim() ? [[label,String(row[index]).trim()]] : [];
  }));
}
