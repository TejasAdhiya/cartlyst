import type {Metadata} from 'next';
import CustomerDashboard from '../customer-dashboard';
export const metadata:Metadata={title:'Find products near you — Cartlyst',description:'Search real products listed by Cartlyst retailers.'};
export default function CustomerPage(){return <CustomerDashboard/>;}
