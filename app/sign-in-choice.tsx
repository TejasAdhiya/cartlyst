'use client';

import Link from './transition-link';
import { Dialog } from 'radix-ui';
import { ArrowRight, ShoppingBag, Store, X } from 'lucide-react';
import './entry.css';

export default function SignInChoice() {
  return <Dialog.Root><Dialog.Trigger className="entry-signin">Sign in <ArrowRight size={15}/></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="entry-overlay"/><Dialog.Content className="entry-dialog">
      <span className="entry-kicker">WELCOME TO CARTLYST</span>
      <Dialog.Title>Make yourself<br/><em>at home.</em></Dialog.Title>
      <Dialog.Description>Find your next purchase or bring your store online. Choose your side of Cartlyst.</Dialog.Description>
      <div className="entry-role-list">
        <Link href="/for-customers" className="entry-role"><ShoppingBag/><span><strong>Customer login</strong><small>Discover products from nearby stores</small></span><ArrowRight size={19}/></Link>
        <Link href="/workspace" className="entry-role"><Store/><span><strong>Retailer login</strong><small>Give your store a digital front door</small></span><ArrowRight size={19}/></Link>
      </div>
      <p className="entry-access-note">Explore either experience. No account is required in this local preview.</p>
      <Dialog.Close className="entry-close" aria-label="Close sign in"><X size={20}/></Dialog.Close>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
