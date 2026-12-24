// Words the source prints wrongly inside its passages ("they tum the shaft"). The text stays as the source has it; such a word carries the wavy line of a spelling mistake, and a tap says what belongs there.
// Found by reading every passage, corrected by AI and marked as such. An entry is the place, the wrong word in brackets, then the right word and its meaning.
const LIST = `This forces [magna] to rise>magma>صهارة
most important [itatin] anatomists>Italian>إيطاليين
a matter [or] opinion>of>من
have been to find [so] interesting>some>بعض
early economic [wines] of merit>writings>كتابات
give you a [favor] of his>flavor>لمحة، نكهة
early Chinese [wings] on economics>writings>كتابات
its price would [fail]>fall>ينخفض
definition of [Suitability] may be taken>sustainability>الاستدامة
live in true [suitability]>sustainability>الاستدامة
But what [it] sustainability>is>هي
spin, they [tum] the shaft>turn>يدير
The [tuning] shaft provides>turning>الدوّار
used to be called [winds]>windmills>طواحين هواء
used them to grind [grin]>grain>حبوب
potential to [Scout] more than>support>يدعم
such as [con] or a>coal>فحم
when my [ant] punishes>aunt>عمّة، خالة
does to the second [canter]>daughter>ابنة
new country while [string] to learn>trying>محاولين
My aunt [was] her children to>wants>تريد
valuable for [any] reasons>many>كثيرة
most [costeffective] way>cost-effective>موفّر، قليل التكلفة
a [meatbased] diet>meat-based>قائم على اللحوم
matters, [sort] of us focus>some>بعض
Genetic [clothing], or the process>cloning>استنساخ
having [and] energized feeling>an>أداة تنكير
the basis [foe] all>for>لـ
chamber with a [car] or a key>bar>قضيب، ذراع
called the “[Low] of Effect>Law>قانون
individualism, [selfenhancement] and>self-enhancement>تعزيز الذات
toward others [in] an important part>is>هو
lost by the [soll] it is>soil>تربة
arrived in the [Americans], he>Americas>الأمريكتين
The entire plant [mat] be cut>may>يمكن أن
after transplanting, is [doing] when>done>يتم
health agencies have [amounted] television>mounted>نظّمت
some airline [fights], was>flights>رحلات جوية
finding through [farther] experiments>further>إضافية
icecaps [from] the hydrosphere>form>تكوّن
system that a [county] needs>country>بلد
needs to work [property]>properly>كما ينبغي
The city [bad] relied>had>كانت قد
who work now, [da] so>do>يفعلون
leader, Attila the [Hum]>Hun>من الهون
any lasting [tentorial] expansion>territorial>إقليمي، في الأراضي
in the western [India] Ocean>Indian>الهندي
Animals that have [sells] have>shells>أصداف
and nutrients [arc] usually>are>تكون
a part of [in] admires>me>ـي (جزء منّي)
to be cared [or] by>for>يُعتنى به
by [fa] physician>a>أداة تنكير
in the UK and [live] hours>five>خمس
available [o] other organisms>to>لـ
For [reply] the symbol>example>مثال
up to 250 [mum] is one>mm>مليمتر`;
export type Slip = { wrong: string; right: string; ar: string };
const SLIPS = LIST.split("\n").map((l) => { const [place, right, ar] = l.split(">"), at = place.indexOf("["), wrong = place.slice(at + 1, place.indexOf("]")); return { text: place.replace(/[[\]]/g, ""), at, wrong, right, ar }; });
/** the misprints of one sentence: where each wrong word starts */
export const slips = (sentence: string) => SLIPS.flatMap((s) => { const k = sentence.indexOf(s.text); return k < 0 ? [] : [{ start: k + s.at, wrong: s.wrong, right: s.right, ar: s.ar }]; });
/** a sentence as it should have been printed, for the voice */
export const repaired = (sentence: string) => slips(sentence).sort((a, b) => b.start - a.start).reduce((t, s) => t.slice(0, s.start) + s.right + t.slice(s.start + s.wrong.length), sentence);
/** the words on the page that stand where a misprint stands */
export function misprints(root: HTMLElement): Map<HTMLElement, Slip> {
  const found = new Map<HTMLElement, Slip>();
  for (const line of root.querySelectorAll<HTMLElement>("p [data-say]")) for (const slip of slips(line.textContent ?? "")) {
    const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT); let at = 0, n = walk.nextNode() as Text | null;
    while (n && at + n.data.length <= slip.start) { at += n.data.length; n = walk.nextNode() as Text | null; }
    const el = n?.parentElement?.closest<HTMLElement>(".w"); if (el) found.set(el, slip);
  }
  return found;
}
