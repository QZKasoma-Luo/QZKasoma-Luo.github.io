// The résumé, cabin by cabin: what the hangar has on board, and what Record.astro puts under
// the other pages. It all comes from the files the front page reads, so nothing is written twice.
import { getCollection, getEntry } from 'astro:content';
import { byOrder, isPublic } from '../lib/content';
import type { Cabin } from './hangar/hall/plan';

export interface Entry {
  id: Cabin;
  /** Number and name of the cabin. */
  n: string;
  name: string;
  title: string;
  dates?: string;
  where?: string;
  bullets: string[];
  /** Degrees or projects, one line each. */
  rows: { name: string; href?: string; text?: string; note: string }[];
  lists: { name: string; items: string[] }[];
  /** Something the reader should know about it. */
  note?: string;
  paper?: { title: string; authors: string; venue: string };
  links: [string, string][];
}

const kinds: Record<string, string> = { group: 'Group project', independent: 'Independent' };
const span = (d: { start: string; end?: string; current: boolean }) => `${d.start} — ${d.current ? 'Present' : d.end}`;

export async function record(): Promise<Entry[]> {
  const resume = (await getEntry('resume', 'resume'))!.data, jobs = (await getCollection('experience')).filter(isPublic);
  const projects = (await getCollection('projects')).filter((p) => isPublic(p) && p.data.verified && !p.data.draft).sort(byOrder);
  const paper = (await getCollection('research')).find((r) => r.id === 'ieee-access-iout-ddos' && isPublic(r))?.data;
  const bare = { bullets: [], rows: [], lists: [] };
  const job = (id: string) => {
    const { role, org, location, bullets, ...when } = jobs.find((j) => j.id === id)!.data;
    return { ...bare, title: role, dates: span(when), where: [org, location].filter(Boolean).join(' · '), bullets };
  };
  const { education: studies } = resume, { school, location } = studies[0];
  const entries: Omit<Entry, 'n'>[] = [
    {
      id: 'campus', name: 'UVic', links: [['Ring Road', '/explore/campus/']], ...bare,
      title: 'Two degrees', dates: `${studies[studies.length - 1].start} — Present`, where: `${school} · ${location}`,
      rows: studies.map((e) => ({ name: e.degree, text: e.field, note: span(e) })),
    },
    { id: 'mill', name: 'Nicholson', links: [['The debarker', '/explore/machines/#debarker']], ...job('nicholson') },
    {
      id: 'line', name: 'Flextronics', links: [['Production line', '/explore/line/'], ['The dashboard', '/projects/changeover-dashboard/']], ...job('flex'),
      note: 'The dashboard was an internal tool and was never public.',
    },
    {
      id: 'bench', name: 'Projects', links: [['Nearest digits', '/explore/digits/'], ['All projects', '/projects/']], ...bare, title: 'Projects and skills',
      rows: ['liuxi', 'cuda-knn', 'pigy', 'rag-demo'].flatMap((id) => projects.filter((p) => p.id === id)).map(({ id, data }) => ({ name: data.title, href: `/projects/${id}/`, note: `${kinds[data.kind]} · ${data.status === 'in-progress' ? 'in progress' : data.year}` })),
      lists: [...resume.skills.map((s) => ({ name: s.group, items: s.items })), { name: 'Certificates', items: resume.certificates }],
    },
    { id: 'class', name: 'SENG 321', links: [['Experience', '/#experience']], ...job('teaching-assistant-seng321') },
    {
      id: 'lab', name: 'SOLIDS Lab', links: [['Sea network', '/explore/network/'], ['The paper', '/research/ieee-access-iout-ddos/']], ...job('research-assistant-solids'),
      paper: paper && { title: paper.title, authors: paper.authors.join(', '), venue: `${paper.venue}, ${paper.year}` },
    },
  ];
  return entries.map((e, i) => ({ ...e, n: `0${i + 1}` }));
}
