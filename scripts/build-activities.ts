/**
 * Writes public/class-activities.json: the activities a teacher can lock a
 * class code to. Run by "npm run build", so the live site always publishes
 * the list that matches its pages. The Sheet's "Start a class code…" dialog
 * and teacher/Start-ClassCode.ps1 read it from the site.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { CLASS_ACTIVITIES } from '../utils/classActivities';

const seen = new Set<string>();
for (const a of CLASS_ACTIVITIES) {
  if (seen.has(a.id)) throw new Error(`Activity listed twice: ${a.id}`);
  if (!/^[a-z0-9][a-z0-9_/-]{0,119}$/i.test(a.id)) throw new Error(`Activity id the Google script would refuse: ${a.id}`);
  if (!a.title || a.title === 'Unknown Mode') throw new Error(`Activity without a name: ${a.id}`);
  seen.add(a.id);
}
mkdirSync('public', { recursive: true });
writeFileSync('public/class-activities.json', JSON.stringify({ version: 1, activities: CLASS_ACTIVITIES }, null, 1) + '\n');
console.log(`class-activities.json: ${CLASS_ACTIVITIES.length} activities`);
