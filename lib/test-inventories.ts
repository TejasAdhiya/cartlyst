export const testInventories=[
 {id:'01-electronics-demo',label:'01 · Electronics demo',description:'Sample electronics with fictional offers and policies.',products:35,synthetic:true},
 {id:'02-mobile-counter',label:'02 · Mobile & accessories',description:'Variants, card discounts and accessory bundles.',products:13,synthetic:true},
 {id:'03-laptop-studio',label:'03 · Laptop studio',description:'Laptop pricing, cashback and accessories.',products:9,synthetic:true},
 {id:'04-home-appliances',label:'04 · Home appliances',description:'Delivery, installation and replacement conditions.',products:6,synthetic:true},
 {id:'05-entertainment',label:'05 · TV & entertainment',description:'Televisions, headphones and speaker offers.',products:8,synthetic:true},
 {id:'06-mixed-electronics',label:'06 · Mixed electronics',description:'Broad catalog coverage and bank eligibility.',products:35,synthetic:true},
 {id:'07-clearance',label:'07 · Clearance & low stock',description:'Sold-out products, low quantities and discount limits.',products:35,synthetic:true},
 {id:'08-premium-trade-in',label:'08 · Premium & trade-in',description:'Premium devices and conditional exchange valuations.',products:11,synthetic:true},
 {id:'09-delivery-policy',label:'09 · Delivery & policy desk',description:'Local delivery, fees and replacement restrictions.',products:35,synthetic:true},
 {id:'10-unknown-details',label:'10 · Missing information',description:'Unknown prices, stock and unspecified policies.',products:35,synthetic:true},
] as const;
export function testInventoryPath(id:string){return testInventories.some(item=>item.id===id)?'/test-inventories/'+id+'.xlsx':null;}
