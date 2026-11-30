// Explicitly retire old bookmarks/API consumers. This endpoint can never place telephone calls.
export async function POST(){return Response.json({error:'Telephone callbacks have been removed. Use Call agent for an in-app voice call.'},{status:410});}
