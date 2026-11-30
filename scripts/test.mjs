import {spawnSync} from 'node:child_process';

// Network-free suite: no server, account credentials, downloads or package installs.
const checks=[
 ['node_modules/typescript/bin/tsc','--noEmit','-p','tsconfig.check.json'],
 ...['inventory','product-identification','catalog-matching','photo-policy','official-image-discovery','store-agent','test-inventories','browser-call','conversation-insights','stock-command'].map(name=>['--experimental-strip-types','tests/'+name+'.test.ts']),
 ...['image-storage','icecat-validation','inventory-photos','browser-call-storage','conversation-storage','browser-call-lifecycle','store-directory'].map(name=>['tests/'+name+'.test.mjs']),
];
for(const args of checks){
 console.log('\n> node '+args.join(' '));
 const result=spawnSync(process.execPath,args,{stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status||1);
}
console.log('\nAll offline checks passed.');
