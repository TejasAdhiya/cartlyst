import {assistantConfig,type AgentStore,type AgentProduct} from './store-agent.ts';
export function webCallOverrides(store:AgentStore,products:AgentProduct[],snapshotAt:string,incoming=false){
 const config=assistantConfig(store,products,snapshotAt);
 return {model:config.model,firstMessage:incoming?`Hi! I’m ${store.agentName ? store.agentName+', the AI assistant' : 'the AI assistant'} for ${store.name}. You accepted an in-app call. What can I help you find today?`:config.firstMessage,artifactPlan:{recordingEnabled:false},maxDurationSeconds:480};
}
export function voiceErrorMessage(error:unknown){const e=error as {name?:string;type?:string;message?:string};if(e?.name==='NotAllowedError'||e?.type==='permissions-error')return 'Microphone access was denied. Allow the microphone in your browser, then try again.';if(e?.name==='NotFoundError')return 'No microphone was found. Connect a microphone and try again.';if(e?.type==='audio-start-failed')return 'Audio playback was blocked. End this call and tap Call agent again to enable sound.';return 'The voice connection could not be established. Check your microphone, connection and Vapi configuration, then try again.';}
