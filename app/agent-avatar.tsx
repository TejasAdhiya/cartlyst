import type {AgentAvatarKind} from '@/lib/agent-profile';
export default function AgentAvatar({kind='lime'}:{kind?:AgentAvatarKind}){
 return <span aria-hidden="true" className={'agent-face agent-face-'+kind}><i/><i/><b/></span>;
}
