const words = new Set(
  "i am was we my me could can would please you this it the a to on for with at another have want need no not do did don t take accept parcel order item purchase back return send keep anymore refuse reject decline changed mind yours wrong ordered mine belongs someone else family brother father mother recipient delivery bring come try again later redeliver retry deliver postpone rebook next week day time home away available office out busy holiday gone missed courier gate place cash wallet card credit debit bank qr scan digital digitally gpay transfer pay paying payments instead advance electronic link change new correct details location moved shift building apartment directions update team person somebody real someone staff help call complain complaint talk speak connect manager representative customer service executive support agent connect operator parcel cancel schedule shift change payment method mode collect buy money already got received bought waiting too late issue different reschedule online slot address never sent doorstep mujhe bhai paise cash nahi hai wapas lena tha ghar mein baad bhejo se baat karni kisi karo kal चाहिए नहीं भेजो वापस பணம் இல்லை வேண்டும்".split(
    " ",
  ),
);
export function features(c, t) {
  const tokens =
    t
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{M}]+/gu) || [];
  const safe = tokens.filter((w) => words.has(w)).slice(0, 32);
  if (safe.length < 2 || tokens.length > 64) return null;
  return safe.join(" ");
}

export const installed=()=>true;
const training={
human:'operator human person customer service executive send representative staff manager team agent support kisi se baat karni',
pay:'online payment advance digital electronic card wallet link pay change cash upi qr bank transfer gpay prepaid',
slot:'later away office postpone busy retry redeliver rebook time slot schedule next week home available kal bhejo',
address:'address apartment new correct moved flat road location landmark wrong building gate',
return:'reject refuse declined changed mind cancel return back unwanted take anymore wapas nahi chahiye',
other:'already received family someone order parcel item delivery please could want would you this'
};
const centers=Object.entries(training).map(([label,t])=>[label,new Set(t.split(' '))]);
export async function classify(c,t,predict){
 const text=features(c,t);if(!text)return null;
 if(predict)return predict(text);
 const tokens=new Set(text.split(' '));
 const scores=centers.map(([label,center])=>[label,[...tokens].filter(x=>center.has(x)).length/Math.sqrt(center.size*tokens.size)]).sort((a,b)=>b[1]-a[1]);
 return scores[0][1]>.11&&scores[0][1]>scores[1][1]?scores[0][0]:null;
}
