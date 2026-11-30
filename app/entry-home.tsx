'use client';
import BrandMark from './brand-mark';

import Link from './transition-link';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowDown, ArrowRight, Check, MapPin, Search, ShoppingBag, Store } from 'lucide-react';
import SignInChoice from './sign-in-choice';
import './landing.css';
import './entry.css';

export default function EntryHome({ customer = false }: { customer?: boolean }) {
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const rotate = useSpring(useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 100]), { stiffness: 65, damping: 25 });
  const reveal = { initial: reduced ? false as const : { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: .7 } };
  return <div className={`landing-page entry-home ${customer ? 'entry-customer' : ''}`}>
    <header className="cl-header"><div className="cl-container cl-nav"><Link href="/" className="cl-brand" aria-label="Cartlyst home"><BrandMark/>cartlyst<span className="cl-brand-period">.</span></Link><nav aria-label="Main navigation"><Link href="/for-customers">For customers</Link><Link href="/workspace">For retailers</Link></nav><SignInChoice/></div></header>
    <main>
      <section className="cl-container entry-hero">
        <motion.div className="entry-copy" {...reveal}>
          <div className="entry-kicker"><span/> {customer ? 'YOUR NEIGHBOURHOOD. YOUR NEXT FIND.' : 'A NEW CONNECTION FOR LOCAL RETAIL'}</div>
          <h1>{customer ? <>Great finds.<br/>Closer than<br/><em>you think.</em></> : <>Your next find.<br/>Your next<br/><em>connection.</em></>}</h1>
          <p>{customer ? 'Find the products you want in the stores around you. See listed prices, offers and stock before you head out.' : 'The stores around you have a lot to offer. Cartlyst brings their shelves closer to the people looking for them.'}</p>
          <div className="entry-actions"><Link href={customer ? '/customer' : '/for-customers'} className="cl-button cl-button-lime">{customer ? <Search size={17}/> : <ShoppingBag size={17}/>} {customer ? 'Search local inventory' : 'I’m here to shop'}<ArrowRight size={17}/></Link><Link href={customer ? '#how-it-works' : '/workspace'} className="cl-text-link">{customer ? 'How it works' : 'I run a store'}<ArrowRight size={16}/></Link></div>
          <div className="entry-hero-note"><span/>Real retailer listings. A little closer to home.</div>
        </motion.div>
        <div className="entry-world" aria-label="Illustration of customers connecting with local stores">
          <div className="entry-grid"/><motion.div className="entry-orbit" style={{ rotate }}><i/><i/><i/></motion.div>
          <motion.div className="entry-sculpture" style={{ rotate }}><img src="/images/cartlyst-sonic.webp" alt="Sculptural chrome ribbon connecting the Cartlyst world" width={1536} height={1024} fetchPriority="high"/></motion.div>
          <motion.div className="entry-search-card" {...reveal} transition={{ duration: .8, delay: .2 }}><span className="entry-kicker">{customer ? 'LESS SEARCHING. MORE FINDING.' : 'THE LOCAL CONNECTION'}</span><div className="entry-search-line"><Search size={19}/><span>What are you looking for?</span><ArrowRight size={19}/></div><div className="entry-chips"><span>Phones</span><span>Laptops</span><span>Audio</span></div><Link href="/customer">Explore store inventory <ArrowRight size={15}/></Link></motion.div>
          <motion.div className="entry-store-tag" animate={reduced ? {} : { y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 6 }}><span><Store size={22}/></span><div><small>LOCAL STORES</small><strong>Around your corner.</strong></div><MapPin size={18}/></motion.div>
          <span className="entry-world-caption">PEOPLE + PRODUCTS + POSSIBILITY</span>
        </div>
        <div className="entry-baseline"><span>{customer ? 'A better way to shop locally.' : 'One platform. Both sides of retail.'}</span><a href="#how-it-works">EXPLORE CARTLYST <ArrowDown size={14}/></a><span>BUILT WITH LOCAL IN MIND</span></div>
      </section>
      <section id="how-it-works" className="cl-container entry-process"><motion.div {...reveal}><div className="cl-section-index"><span>01 / {customer ? 'FROM SEARCH TO STORE' : 'GOOD RETAIL GOES BOTH WAYS'}</span><span>A LITTLE LESS FRICTION</span></div><h2>{customer ? <>Know before<br/><em>you go.</em></> : <>A neighbourhood of stores.<br/><em>A world of possibility.</em></>}</h2></motion.div>
        <div className="entry-steps">{(customer ? [ ['Search your way.', 'Look for a product, explore a category or narrow your search by city.'], ['See the details.', 'Compare retailer-listed prices, offers and reported availability.'], ['Find your store.', 'Explore registered retailers and talk to their store agents before you visit.'] ] : [ ['Discover what’s near.', 'Customers can search the inventory that retailers actually list.'], ['Bring your shelf online.', 'Retailers can upload inventory, review categories and keep stock up to date.'], ['Make the connection.', 'Useful store information brings the next visit a little closer.'] ]).map(([title, text], index) => <motion.article key={title} {...reveal} transition={{ duration: .6, delay: index * .1 }}><span>0{index + 1}</span><h3>{title}</h3><p>{text}</p></motion.article>)}</div>
      </section>
      <section className="entry-paths"><div className="cl-container"><motion.div {...reveal}><span className="entry-kicker">{customer ? 'READY WHEN YOU ARE' : 'FIND YOUR SIDE OF CARTLYST'}</span><h2>{customer ? 'Your next find starts here.' : 'Different needs. Same connection.'}</h2></motion.div><div className="entry-path-grid"><Link href="/customer" className="entry-path"><ShoppingBag size={29}/><span className="entry-kicker">FOR CUSTOMERS</span><h3>Find it.<br/><em>Then find your way.</em></h3><p>Explore products, prices and offers from registered retailers.</p><span className="entry-path-link">Browse products <ArrowRight size={20}/></span></Link><Link href="/workspace" className="entry-path"><Store size={29}/><span className="entry-kicker">FOR RETAILERS</span><h3>Your store.<br/><em>More connected.</em></h3><p>Bring your inventory together and make it easier to discover.</p><span className="entry-path-link">Open retailer workspace <ArrowRight size={20}/></span></Link></div><p className="entry-disclaimer"><Check size={14}/> Inventory is supplied by retailers. Confirm stock and offers before travelling.</p></div></section>
    </main>
    <footer className="cl-container entry-footer"><Link className="cl-brand" href="/"><BrandMark/>cartlyst<span className="cl-brand-period">.</span></Link><p>Closer to the store. Closer to what matters.</p><a href="https://www.linkedin.com/in/tejasadhiya" target="_blank" rel="noopener noreferrer">Tejas Adhiya · LinkedIn <ArrowRight size={14}/></a><span>© 2026 Cartlyst</span></footer>
  </div>;
}
