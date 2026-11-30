export const avatars = ['lime','peach','lavender','sky'] as const;
export type AgentAvatarKind = typeof avatars[number];
export type AgentProfile = {displayName:string; avatar:AgentAvatarKind};
export function agentProfile(name?:string, avatar?:string):AgentProfile{
 return {displayName:name||'', avatar:avatars.find(value=>value===avatar)||'lime'};
}
