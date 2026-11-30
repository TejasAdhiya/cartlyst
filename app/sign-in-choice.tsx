'use client';

import Link from './transition-link';
import { Dialog } from 'radix-ui';
import { ArrowRight, ShoppingBag, Store, X } from 'lucide-react';
import './entry.css';

export default function SignInChoice() {
  return <Dialog.Root><Dialog.Trigger className="entry-signin">Get started <ArrowRight size={15}/></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="entry-overlay"/><Dialog.Content className="entry-dialog">
      <span className="entry-kicker">WELCOME TO CARTLYST</span>
      <Dialog.Title>Make yourself<br/><em>at home.</em></Dialog.Title>
      <Dialog.Description>Find your next purchase or bring your store online. Choose your side of Cartlyst.</Dialog.Description>
      <div className="entry-role-list">
        <Link href="/for-customers" className="entry-role"><ShoppingBag/><span><strong>Customer dashboard</strong><small>Discover products from nearby stores</small></span><ArrowRight size={19}/></Link>
        <Link href="/workspace" className="entry-role"><Store/><span><strong>Retailer workspace</strong><small>Manage inventory and your store agent</small></span><ArrowRight size={19}/></Link>
      </div>
      <Dialog.Close className="entry-close" aria-label="Close workspace chooser"><X size={20}/></Dialog.Close>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
