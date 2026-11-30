import type { SavedProduct } from '@/app/product-catalog';

export type StockOperation = 'sold' | 'received' | 'set';
type StockProduct = Pick<SavedProduct, 'name' | 'sku' | 'brand' | 'id'>;
export type StockCommand = { operation?: StockOperation; amount?: number; productId?: string; candidateIds?: string[] };

const numbers: Record<string, number> = {
  zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10,
  eleven:11, twelve:12, thirteen:13, fourteen:14, fifteen:15, sixteen:16, seventeen:17,
  eighteen:18, nineteen:19, twenty:20, ek:1, do:2, teen:3, chaar:4, paanch:5,
  'एक':1, 'दो':2, 'तीन':3, 'चार':4, 'पाँच':5, 'पांच':5, 'छह':6, 'सात':7, 'आठ':8, 'नौ':9, 'दस':10, 'शून्य':0,
};
const normalize = (value: string) => value.toLowerCase().normalize('NFKC')
  .replace(/[०-९]/g, digit => String('०१२३४५६७८९'.indexOf(digit)))
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const contains = (text: string, phrase: string) => !!phrase && (' '+text+' ').includes(' '+phrase+' ');

const skuColors:Record<string,string>={blk:'black',bl: 'black',slv:'silver',wht:'white',blu:'blue',grn:'green',gld:'gold',gry:'grey',pnk:'pink',pur:'purple',red:'red',org:'orange'};
export function stockVariant(product: StockProduct) {
 const sku=normalize(product.sku || '').split(' ');
 const color=skuColors[sku.at(-1) || ''];
 const capacity=sku.at(-2);
 return [color, capacity&&/^\d{2,4}$/.test(capacity)?capacity+' GB':''].filter(Boolean).join(' ');
}

export function stockReply(value: string) {
  const spoken = normalize(value);
  if (/^(yes|confirm|yes confirm|yes please|confirm it|yes save it|save it|haan|han|हाँ|हां|पुष्टि करो)$/.test(spoken)) return 'confirm';
  if (/^(no|cancel|stop|no cancel|cancel it|do not confirm|don t confirm|नहीं|रद्द करो)$/.test(spoken)) return 'cancel';
}

export function parseStockCommand(value: string, products: StockProduct[], previous: StockCommand = {}, numberedChoices = false): StockCommand {
  const text = normalize(value);
  if(/\b(?:not|never|don t|didn t|haven t)\b|नहीं/.test(text))return {};
  if(previous.productId && !previous.operation){
    const choice = text.match(/^(?:option |number )?(one|1|एक|two|2|दो|three|3|तीन)$/u);
    if(choice && numberedChoices){
      const options:StockOperation[]=['received','sold','set'];
      return {...previous,operation:options[(numbers[choice[1]]??Number(choice[1]))-1]};
    }
    if(choice && previous.amount!==undefined)return previous;
  }
 const operations: StockOperation[] = [];
  if (/\b(sold|sell|selling|remove|subtract|decrease|deduct|stock out|went out)\b|^(?:a )?sale$|बेच|बिक|घटा/.test(text)) operations.push('sold');
  if (/\b(receive|received|receiving|arrived|came in|stock in|add|added|restock|restocked|increase|aaye)\b|^(?:a )?delivery$|आए|आये|आया|जोड़|बढ़ा|रिसीव/.test(text)) operations.push('received');
  if (/\bset\b|\b(?:update|change)\b.*\bto\b|^(?:the |new )?total(?: stock)?$|बचा|कुल/.test(text) || (!operations.length && text.includes('कर दो'))) operations.push('set');
  const token = '(\\d+|' + Object.keys(numbers).join('|') + ')';
  const unitHits = [...text.matchAll(new RegExp('(?:^| )'+token+' (?:pieces?|units?|items?|पीस|यूनिट)(?= |$)','gu'))];
  const plain = text.match(new RegExp('^(?:(?:sold|sell|add|receive|received|remove|set)(?: the stock to| stock to)? )?'+token+'$','u'));
  const to = operations.length === 1 && operations[0] === 'set' ? text.match(new RegExp('(?:^| )(?:to|at) '+token+'$','u')) : null;
  const leading = operations.length===1 ? text.match(new RegExp('(?:^| )(?:sold|sell|add|received|remove|subtract|set) '+token+' (?!inch(?:es)? |gb |tb |cm |mm )','u')) : null;
  // Bind a bare quantity to a catalogue name so model and capacity digits stay out of the count.
  const beforeProduct = text.match(new RegExp('(?:^| )(?:update|add|receive|received|sold|sell|restock)(?: (?:uh|um))? '+token+' (.+)$','u'));
  const productCount = beforeProduct && products.some(product=>{
    const name=normalize(product.name),brand=normalize(product.brand||'');
    const alias=brand&&name.startsWith(brand+' ')?name.slice(brand.length+1):name;
    return [name,alias].some(label=>label && (beforeProduct[2]+' ').startsWith(label+' '));
  }) ? beforeProduct[1] : undefined;
  const amount = unitHits.length===1 ? unitHits[0][1] : unitHits.length===0 ? (plain || to || leading)?.[1] ?? productCount : undefined;
  const expressedColor=Object.values(skuColors).find(color=>contains(text,color));
 const matches = products.flatMap(product => {
    const name = normalize(product.name), brand = normalize(product.brand || '');
    const sku = normalize(product.sku || '');
    if (sku.length >= 3 && contains(text, sku)) return [{id:product.id,score:1000+sku.length}];
    const alias = brand && name.startsWith(brand+' ') ? name.slice(brand.length+1) : name;
    const found = [name, alias].find(candidate => contains(text,candidate) &&
      !new RegExp('(?:^| )'+candidate+' (?:pro|max|plus|ultra|mini|lite|air|fe|se)(?: |$)','u').test(text));
    if(!found&&!(expressedColor&&previous.candidateIds?.includes(product.id)))return [];
    const color=stockVariant(product).split(' ')[0];
    if(expressedColor&&expressedColor!==color&&!contains(name,expressedColor))return [];
    return [{id:product.id,score:(found?.length??0)+1}];
 }).sort((first, second) => second.score-first.score);
 const strongest=matches.filter(match=>match.score===matches[0]?.score);
 const resolvingVariant=!!expressedColor&&!!previous.candidateIds?.length;
 return {
    operation:operations.length===1 ? operations[0] : operations.length===0 ? previous.operation : undefined,
    amount:amount===undefined ? unitHits.length ? undefined : previous.amount : numbers[amount]??Number(amount),
    productId:strongest.length===1 ? strongest[0].id : strongest.length||resolvingVariant ? undefined : previous.productId,
    candidateIds:strongest.length>1 ? strongest.map(match=>match.id) : strongest.length ? undefined : previous.candidateIds,
  };
}
