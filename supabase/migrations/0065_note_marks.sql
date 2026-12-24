-- Three reference marks ([4], [6], [7]) that came along when the source copied this passage; the voice read them as numbers.
update public.passages set passage_text = replace(regexp_replace(passage_text, '\[\d+\]', '', 'g'), E'\n Sources', E'\nSources') where id = 'r03-p01';
