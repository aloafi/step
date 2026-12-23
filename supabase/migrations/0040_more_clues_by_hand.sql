-- More questions with the sentence that holds their answer (see 0021, 0035), each one chosen by reading it next to the question.
do $do$ declare c jsonb := $clue${
"r46-q003": "A man was not brave if he did something just to prove his courage.",
"r37-q035": "Scientists at an Alaskan laboratory have been busy analyzing the unknown substance.",
"r47-q039": "Bone broth is a traditional food that provides the human body with forms of calcium, magnesium, phosphorus, and other minerals that are easy to consume, digest, and absorb.",
"r39-q009": "Two-dimensional scanners are the most common form of scanner and are generally used to record hard-copy (paper) documents.",
"r17-q030": "To do this, our body produces larger quantities of the chemicals cortisol, adrenaline and noradrenaline, which trigger it to have a higher heart rate.",
"r17-q025": "Therefore, they did not have time to read much.",
"r17-q026": "The conclusions of his research are as follows: students who said they never or hardly ever used dictionaries often spoke English well but usually wrote poorly",
"r16-q039": "My aunt often gets upset with her because she is much Americanized and they cannot understand each other Even when my ant punishes her, this daughter does not understand what my aunt is talking about.",
"r16-q029": "who wrote a comprehensive, widely respected history of economic thought in 1954",
"r16-q028": "no piece of reasoning on strictly economic topics has come down to us that can be called \"Scientific\" within our meaning of the term",
"r05-q080": "In practice, it is mainly the cells of the conducting vessels that become lignified, and they and their surrounding supporting cells are the main ingredient in timber.",
"r47-q011": "The fast-food industry is a multibillion-dollar industry.",
"r47-q009": "The fast-food industry is a multibillion-dollar industry.",
"r44-q032": "Algorithms developing a step-by-step solution to the problem, or the rules to follow to solve the problem.",
"r48-q036": "Studying marine science at the Great Barrier Reef, architecture in Europe, or environmental sciences in the Amazon rainforest provides new meaning to the typical classroom experience not possible on campus.",
"r43-q012": "Learning sociology helps us understand how social forces influence our goals, attitudes, behavior, and personality.",
"r43-q010": "Furthermore, learning sociology helps to cast aside our own biased assumptions, stereotypes and ethno-centric thinking and practices to become more critical, broad-minded and respectful in our interpersonal and inter-group relationships.",
"r43-q009": "This helps us to appreciate the social and non-biological forces that affect, influence and shape our lives as individuals, groups, and communities.",
"r49-q020": "A frequent, long-distance flier would want to consider both.",
"r48-q031": "The report includes sensible suggestions such as introducing health education and awareness-raising campaigns, but also asks countries to act and ban the direct advertising of junk food to children.",
"r42-q029": "The virus won't need a great war to help it cover the earth; it will be enough for one carrier to get on an airplane and, in less than 20 hours, cover the distance between Tokyo and New York, or between Sydney and Doha.",
"r42-q031": "The virus began in conditions that were perfect to help it spread across the globe, turning the battlefields of World War I into huge centers of infection.",
"r43-q034": "As one example of these cultural differences, research conducted by Shinobu Kitayama and his colleagues found that East Asians were more likely than Westerners to experience happiness as a result of their connections with other people, whereas Westerners were more likely to experience happiness as a result of their own personal accomplishments.",
"r45-q014": "After that, in the upper parts of the atmosphere, it will burn up.",
"r38-q033": "Psychologists have used classical conditioning successfully with people too.",
"r38-q032": "B.F. Skinner (1904-1990) was one of the first scientists to study operant conditioning.",
"r40-q040": "Scientists at an Alaskan laboratory have been busy analyzing the unknown substance.",
"r44-q041": "Scientists at an Alaskan laboratory have been busy analyzing the unknown substance.",
"r42-q039": "My aunt often gets upset with her because she is much Americanized and they cannot understand each other Even when my ant punishes her, this daughter does not understand what my aunt is talking about.",
"r45-q040": "My aunt often gets upset with her because she is much Americanized and they cannot understand each other Even when my ant punishes her, this daughter does not understand what my aunt is talking about.",
"r49-q035": "who wrote a comprehensive, widely respected history of economic thought in 1954"
}$clue$; bad text; begin
  if (select count(*) from public.questions where c ? id) <> (select count(*) from jsonb_object_keys(c)) then raise exception 'clues for unknown questions'; end if;
  update public.questions q set clue = c ->> q.id where c ? q.id and q.clue is distinct from c ->> q.id;
  select string_agg(q.id, ', ') into bad from public.questions q left join public.passages p on p.id = q.passage_id where q.clue is not null and (p.id is null or position(q.clue in p.passage_text) = 0);
  if bad is not null then raise exception 'not in the passage: %', bad; end if;
end $do$;
