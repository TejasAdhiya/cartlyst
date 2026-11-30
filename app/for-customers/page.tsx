import type { Metadata } from 'next';
import EntryHome from '../entry-home';
export const metadata: Metadata = { title: 'Shop close to home — Cartlyst', description: 'Discover products, listed prices and offers from local retailers on Cartlyst.' };
export default function CustomerHome() { return <EntryHome customer/>; }
