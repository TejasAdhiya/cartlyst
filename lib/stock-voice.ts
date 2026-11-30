export function stockVoiceAssistant(language: string) {
 const hindi=language==='hi-IN';
 return {
  name:'Cartlyst Stock Updates',
  firstMessage:hindi?'नमस्ते। बताइए किस प्रोडक्ट का स्टॉक बदलना है।':'Tell me what sold, what arrived, or how much stock is on hand.',
  voice:{provider:'vapi',voiceId:'Elliot',version:2,language:'auto'},
  transcriber:{
   provider:'deepgram',model:'nova-3',language:hindi?'multi':'en',
   endpointing:300, keyterm:['stock received','units sold','stock on hand'],
  },
  model:{provider:'openai',model:'gpt-4o-mini',messages:[{role:'system',content:[
   'You provide voice input and playback for Cartlyst inventory.',
   'The Cartlyst client validates commands and queues all spoken responses.',
   'Produce no conversational response of your own. Never propose or claim any stock change.',
  ].join(' ')}]},
  clientMessages:['transcript'],
  serverMessages:[],
  artifactPlan:{recordingEnabled:false},
  silenceTimeoutSeconds:25,
  maxDurationSeconds:150,
 };
}
