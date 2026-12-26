// What a reader expects in each section, and how to notice that it is already written.
// Each move: key, name, a short hint, words that show it is there, and sentences to start from.
const M = (k, name, hint, re, starts) => ({ k, name, hint, re, starts });
const GAP = /\b(little (is|attention|evidence|research)|few studies|no (study|studies|research|paper)|less attention|remains? (unclear|unknown|unexplored|understudied|limited|scarce|open)|(has|have) (not (yet )?been|rarely been|received (little|limited|less))|not well understood|under-?(studied|researched|explored)|gap in (the|this|our)|(literature|research|knowledge) gap|(is|are) (still )?(lacking|scarce|missing)|overlook|neglect)/i;
const AIM = /\b((this|the|our|present) (paper|study|article|chapter|thesis|research|work) (aims?|examines?|investigates?|analy[sz]es?|asks?|explores?|estimates?|assess(es)?|studies|evaluates?|quantif(y|ies)|addresses)|(aim|purpose|objective|goal)s? of (this|the|our)|we (examine|investigate|ask|analy[sz]e|estimate|assess|explore|quantify)|research questions?)/i;
const ADD = /\b(contribut(e|es|ion|ions)\b[^.]{0,60}\b(literature|research|knowledge|debate|understanding|ways|by|is|are)|contributions? (of|to)|adds? to (the|this|existing)|unlike (previous|earlier|existing|prior)|first (study|paper|to (examine|estimate|analy[sz]e|quantify|provide))|novel(ty)?\b|to (our|the best of our) knowledge)/i;
const OUTLINE = /\b((rest|remainder) of (the|this)|(is|are) (structured|organi[sz]ed) as follows|(paper|article|study|chapter|thesis) (is|proceeds|is then) (structured|organi[sz]ed|as follows|divided)|section (two|2|ii|three|3)\b[^.]{0,80}\b(reviews?|describes?|presents?|discusses|outlines?|explains?|introduces|sets out))/i;
const POLICY = /\b(for polic(y ?-?makers|y|ies)|polic(y|ies|y-?makers)[^.]{0,50}\b(implications?|makers?|should|recommend|lessons?|relevan)|implications? for|governments? (should|could|may)|recommend(s|ed|ation|ations)?\b)/i;
const LIMIT = /\b(limitations?|caveats?|(cannot|can not|does not|do not) (identify|capture|account|observe|rule out|establish)|should be interpreted with (caution|care)|beyond the scope|data constraints?)/i;
const FUTURE = /\b((future|further) (research|work|studies|study|analysis)|left for|next step|avenue)/i;
const MAIN = /\b(we find|(results?|findings?|estimates?|evidence|analysis) (show|suggest|indicate|reveal|confirm|imply|point)s?|we show|the (main|key) (result|finding))/i;
const LIT = /\b(in line with|consistent with|in contrast (to|with)|contrary to|confirms? (the|earlier|previous)|similar to (the )?(results|findings|previous|earlier)|compared with (previous|earlier|other)|differs? from)/i;

export const SECTIONS = {
  abstract: ['Abstract', [
    M('bg', 'Background', 'One sentence on why the topic matters', /\b(important|growing|increas(ed|ing)|key|major|central|crucial|significant role|recent years|despite)\b/i, ['Trade between … and … has expanded considerably, yet …']),
    M('aim', 'Aim', 'What the paper does', AIM, ['This paper examines whether …']),
    M('how', 'Method and data', 'The model, the data and the years', /\b(using|we use|gravity|CGE|general equilibrium|model|data(set)?|panel|regression|estimat|simulat|survey|interviews?)\b/i, ['Using a structural gravity model and trade data for …, we estimate …']),
    M('find', 'Main result', 'The most important finding, with a number if possible', MAIN, ['We find that … raises exports by … per cent.']),
    M('so', 'Meaning', 'Why the result matters for research or policy', /\b(implications?|suggests? that|polic|important for|highlight|underlin|relevan)/i, ['The results imply that …'])]],
  intro: ['Introduction', [
    M('ctx', 'Context', 'The topic and why it matters now', /\b(important|importance|growing|increas(ed|ing|ingly)|major|central|crucial|key role|recent years|past decade|expanded|attention|significant)\b/i, ['Over the past decade, … has attracted growing attention.', 'Since …, trade between … and … has expanded considerably.']),
    M('prev', 'What others found', 'Two or three key studies, with citations', /\b((previous|earlier|existing|prior|recent|several|many|most) (studies|research|work|literature|papers|evidence)|the literature)\b/i, ['Previous studies have focused on …, whereas … has received less attention.']),
    M('gap', 'Research gap', 'What is not known yet', GAP, ['However, little is known about …', 'To our knowledge, no study has examined … at the level of …']),
    M('aim', 'Aim or question', 'What this paper does', AIM, ['This paper examines whether …', 'The aim of this study is to …']),
    M('how', 'Method and data in brief', 'One or two sentences only', /\b(we (use|apply|employ|combine|build|simulate)|using (a|an|the|data)|gravity (model|equation)|CGE|general equilibrium|dataset|panel data|based on (a|an|data))\b/i, ['We use a structural gravity model with data for … over the period …']),
    M('add', 'Contribution', 'What is new compared with others', ADD, ['We contribute to the literature in three ways.', 'Unlike previous work, we …']),
    M('find', 'Main result', 'A short look at the answer', MAIN, ['We find that …']),
    M('plan', 'How the paper is structured', 'Usually the last paragraph', OUTLINE, ['The rest of the paper is structured as follows. Section 2 reviews the literature. Section 3 describes the data and the method. Section 4 presents the results, and Section 5 concludes.'])]],
  lit: ['Literature review', [
    M('scope', 'What this review covers', 'Themes and order, at the start', /\b(this (section|chapter|review) (reviews?|covers?|discusses|summari[sz]es|focuses|is organi[sz]ed)|(two|three|four|several) (strands|streams|groups|bodies|themes))\b/i, ['This section reviews three strands of literature: …']),
    M('group', 'Studies grouped by theme', 'Compare studies, do not list them one by one', /\b((one|first|second|third|another|other) (strand|stream|group|body|set) of|several (studies|authors|papers)|a number of studies|similarly|likewise|also (find|report|show))\b/i, ['A first strand of the literature studies …', 'In line with …, … report that …']),
    M('debate', 'Where studies disagree', 'Opposite results, and possible reasons', /\b(in contrast|by contrast|however|on the other hand|whereas|mixed|inconclusive|contradict|disagree|contrary|conflicting|debate)\b/i, ['Evidence on … is mixed.', 'In contrast to …, … show that …']),
    M('crit', 'Your judgement', 'Limits of the data or methods others used', /\b(limitations?|weakness|(does|do|did) not (consider|account|control|include|address)|fails? to|ignores?|relies on|rely on|biased?|based on (old|aggregate|limited))\b/i, ['A weakness of these studies is that …', 'Most of this work relies on aggregate data, which …']),
    M('gap', 'Gap', 'What is still missing', GAP, ['What remains unclear is whether …']),
    M('link', 'Link to your paper', 'How your work follows from this', /\b(this (paper|study|thesis|article)|we|our (paper|study|analysis))\b[^.]{0,80}\b(fill|address|extend|build|contribute|follow|examine|close)/i, ['This paper addresses this gap by …'])]],
  method: ['Data and method', [
    M('model', 'Model or approach', 'What you use, and why it fits the question', /\b(gravity|CGE|general equilibrium|model|specification|equation|approach|framework|index|indicator)\b/i, ['We estimate the following structural gravity equation: …', 'This approach has the advantage that …']),
    M('data', 'Data source', 'Name the databases', /\b(data (are|is|were|come|comes|on|from)|dataset|database|(from|obtained from|provided by) (the )?(UN |Comtrade|Eurostat|WITS|GTAP|FAO|CEPII|World Bank|WTO|TRAINS))/i, ['Trade data come from …', 'Data on tariffs are taken from …']),
    M('sample', 'Countries, products and years', 'Exactly what is covered', /\b(sample|period|years?|from (19|20)\d\d|(19|20)\d\d\s*(-|–|to|and)\s*(19|20)\d\d|covers?|countries|product (level|groups?)|HS\s?\d)/i, ['The sample covers … over the period …']),
    M('var', 'Variables', 'How each one is measured', /\b(variables?|dummy|measured? (as|by|using)|defined? as|denotes?|where [A-Zβα]|proxy|proxied)\b/i, ['We measure … using …', 'Following …, we define … as …']),
    M('est', 'Estimation or simulation', 'PPML, fixed effects, closure rule, scenarios', /\b(PPML|poisson|OLS|fixed effects?|estimator|estimated? (by|with|using)|standard errors?|clustered|closure|scenarios?|simulat|calibrat|elasticit)/i, ['We estimate the model with PPML and include exporter-time and importer-time fixed effects.', 'We simulate two scenarios.']),
    M('check', 'Robustness', 'How you test that the result is stable', /\b(robust(ness)?|sensitivity|alternative (specification|measure|estimator|sample|assumption)s?|as a check|placebo)\b/i, ['As a robustness check, we …'])]],
  results: ['Results', [
    M('ref', 'Tables and figures explained', 'Tell the reader what to look at', /\b(table|figure|fig\.|column|panel)\s*\(?\d*/i, ['Table … shows that …']),
    M('find', 'Main result first', 'The answer to your question', MAIN, ['The results show that …']),
    M('size', 'Size of the effect', 'Numbers and what they mean in practice', /\b\d+([.,]\d+)?\s?(%|per ?cent|percentage points?|times|million|billion|USD|EUR)/i, ['This implies that exports rise by … per cent.']),
    M('cmp', 'Compared with other studies', 'Same or different from the literature', LIT, ['This is in line with …, who find that …']),
    M('odd', 'Exceptions', 'Results that do not fit, or are not significant', /\b(except(ion|ions)?|however|not (statistically )?significant|insignificant|unexpected|surprising|by contrast|only for)\b/i, ['The effect is not statistically significant for …']),
    M('check', 'Robustness', 'Do other specifications agree?', /\b(robust(ness)?|sensitivity|alternative (specification|measure|estimator|sample)s?)\b/i, ['The results are robust to …'])]],
  disc: ['Discussion', [
    M('find', 'Main result in one sentence', 'Remind the reader', MAIN, ['Overall, the findings indicate that …']),
    M('why', 'Explanation', 'Why did this happen?', /\b(because|due to|explain(s|ed)?|explanation|reasons?|reflects?|driven by|may be (related|linked)|can be attributed)\b/i, ['One possible explanation is that …']),
    M('cmp', 'Compared with other studies', 'Same or different, and why', LIT, ['In contrast to …, we find …']),
    M('pol', 'Policy meaning', 'Who should do what?', POLICY, ['These results have two implications for policy.']),
    M('lim', 'Limits', 'What the paper cannot show', LIMIT, ['This finding should be interpreted with caution because …'])]],
  end: ['Conclusion', [
    M('aim', 'Aim, once more', 'The question in one sentence', /\b(this (paper|study|thesis|article|chapter) (has )?(examined|investigated|analy[sz]ed|asked|estimated|assessed|explored|studied|aimed|set out|shown|provided)|we (have )?(examined|investigated|analy[sz]ed|asked|estimated|assessed))\b/i, ['This paper has examined whether …']),
    M('find', 'Answer', 'The main results, without new numbers', new RegExp(MAIN.source + '|\\b(we found|(results?|findings?) (showed|suggested|indicated)|overall)\\b', 'i'), ['The results indicate that …']),
    M('add', 'Contribution', 'What we know now that we did not know before', ADD, ['The paper contributes to the literature by …']),
    M('pol', 'Policy meaning', 'Who should do what?', POLICY, ['For policymakers in …, the results imply that …']),
    M('lim', 'Limits', 'Short and honest', LIMIT, ['This study has several limitations.']),
    M('next', 'Future research', 'One or two clear ideas', FUTURE, ['Future research could …'])]],
};
/** The kind of section, from the words of its heading. */
export function kindOfHeading(t) {
  t = t.toLowerCase();
  return /abstract|summary/.test(t) && !/conclu/.test(t) ? 'abstract' : /introduc|background/.test(t) ? 'intro' : /literature|review|previous|related (work|studies)|state of the art|theor/.test(t) ? 'lit' : /conclu|closing|final remarks/.test(t) ? 'end' : /discuss|implication/.test(t) ? 'disc' : /result|finding|estimates/.test(t) ? 'results' : /method|data|model|empirical|approach|material|specification/.test(t) ? 'method' : '';
}
const sentences = t => t.replace(/\b(et al|e\.g|i\.e|cf|vs|Fig|Eq|No|Dr|approx)\./g, '$1\u2024').split(/(?<=[.!?])\s+(?=[A-Z“"(])/).map(s => s.replace(/\u2024/g, '.').trim()).filter(Boolean);
/** Looks for each move in the paragraphs of one section. paras: [{ text, cites, el }] */
export function findMoves(kind, paras) {
  return SECTIONS[kind][1].map(m => { for (const p of paras) for (const s of sentences(p.text)) if (m.re.test(s) && words(s) > 4) return { ...m, hit: s, el: p.el }; return { ...m, hit: '' }; });
}
const words = s => s.split(/\s+/).length;
