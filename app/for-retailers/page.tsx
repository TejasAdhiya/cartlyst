import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
export const metadata: Metadata = { title: 'Your store, more connected — Cartlyst', description: 'Bring your retail inventory online with Cartlyst.' };
export default function RetailerHome() { redirect('/workspace'); }
