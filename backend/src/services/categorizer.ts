const RULES: [string, RegExp][] = [
  ['salary', /\b(salary|payroll|sal cr)\b/i],
  ['rent', /\b(rent|landlord|housing society|maintenance)\b/i],
  ['groceries', /\b(bigbasket|blinkit|zepto|grofers|dmart|d-mart|reliance fresh|more retail|grocery|kirana|vegetable|instamart)\b/i],
  ['food', /\b(swiggy|zomato|restaurant|cafe|coffee|pizza|dominos|mcdonald|kfc|burger|dhaba|bakery|eats)\b/i],
  ['transport', /\b(uber|ola|rapido|metro|irctc|petrol|fuel|diesel|hpcl|bpcl|iocl|fastag|toll|redbus|parking)\b/i],
  ['utilities', /\b(electricity|bijli|power|water bill|gas|broadband|airtel|jio|vodafone|vi prepaid|recharge|bsnl|dth|tata play|bescom|pspcl|pstcl)\b/i],
  ['shopping', /\b(amazon|flipkart|myntra|ajio|meesho|nykaa|croma|mall|store|mart)\b/i],
  ['entertainment', /\b(bookmyshow|pvr|inox|cinema|movie|game|steam|playstation)\b/i],
  ['subscriptions', /\b(netflix|spotify|prime video|hotstar|youtube|apple\.com|google play|subscription|sonyliv|zee5)\b/i],
  ['healthcare', /\b(pharmacy|apollo|medplus|hospital|clinic|doctor|diagnostic|lab|1mg|pharmeasy|netmeds)\b/i],
  ['education', /\b(school|college|tuition|course|udemy|coursera|fees|university)\b/i],
  ['loan', /\b(emi|loan|nach|ecs|credit card payment|cc payment)\b/i],
  ['travel', /\b(makemytrip|goibibo|airlines|indigo|air india|hotel|oyo|booking\.com|cleartrip)\b/i],
];

export function categorize(description: string, type: 'income' | 'expense'): string {
  for (const [cat, re] of RULES) {
    if (re.test(description)) {
      if (type === 'income' && cat !== 'salary') continue;
      return cat;
    }
  }
  if (type === 'income') return /\b(interest|int\.?pd|int pd)\b/i.test(description) ? 'interest' : /\brefund|reversal\b/i.test(description) ? 'refund' : 'other';
  return 'other';
}
