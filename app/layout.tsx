import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'Cartlyst — Every call has potential',description:'Store-aware conversations. Real inventory. The right offers. Cartlyst brings context to every retail call.',icons:{icon:'/favicon.svg',shortcut:'/favicon.svg'}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>;}

