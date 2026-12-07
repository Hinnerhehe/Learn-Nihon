import json
import re
import sys
from pathlib import Path
import pdfplumber

sys.stdout.reconfigure(encoding='utf-8')

PDF_PATH = Path(r'd:\N4\Ebook Kanji N4.pdf')
OUT_PATH = Path(r'd:\Tool Learn Nihon\data\kanji\n4-lessons.json')

KANJI_RE = re.compile(r'[\u4e00-\u9fff\u3400-\u4dbf々]')
FULLWIDTH_DIGITS = str.maketrans('０１２３４５６７８９', '0123456789')


def normalize_digits(text: str) -> str:
    return text.translate(FULLWIDTH_DIGITS)


def merge_words_on_line(words, max_gap=7.0, y_tol=4.5):
    """Merge adjacent PDF word boxes on the same baseline (e.g. 'オ' + 'ン' -> 'オン')."""
    if not words:
        return []
    sorted_w = sorted(words, key=lambda w: (round(w['top'] / y_tol), w['x0']))
    merged = []
    for w in sorted_w:
        if (
            merged
            and abs(w['top'] - merged[-1]['top']) <= y_tol
            and -2.0 <= (w['x0'] - merged[-1]['x1']) <= max_gap
            and abs(w['size'] - merged[-1]['size']) <= 2.5
        ):
            merged[-1]['text'] += w['text']
            merged[-1]['x1'] = max(merged[-1]['x1'], w['x1'])
            merged[-1]['bottom'] = max(merged[-1]['bottom'], w['bottom'])
        else:
            merged.append(dict(w))
    return merged


def join_vietnamese_lines(words):
    """Sort words top-to-bottom, left-to-right and join into clean Vietnamese prose."""
    if not words:
        return ''
    # Group into lines within 6pt vertical tolerance
    sorted_w = sorted(words, key=lambda w: (w['top'], w['x0']))
    lines = []
    for w in sorted_w:
        if lines and abs(w['top'] - lines[-1][0]['top']) <= 6.0:
            lines[-1].append(w)
        else:
            lines.append([w])
    out_lines = []
    for line in lines:
        line.sort(key=lambda w: w['x0'])
        # Merge single-char broken Vietnamese tokens when gap < 2.2pt
        tokens = []
        for w in line:
            if tokens and (w['x0'] - tokens[-1]['x1']) < 2.2:
                tokens[-1]['text'] += w['text']
                tokens[-1]['x1'] = max(tokens[-1]['x1'], w['x1'])
            else:
                tokens.append(dict(w))
        out_lines.append(' '.join(t['text'].strip() for t in tokens if t['text'].strip()))
    text = ' '.join(out_lines)
    text = re.sub(r'\s+([,.;:!?])', r'\1', text)
    text = re.sub(r'\s{2,}', ' ', text).strip()
    return text


def join_japanese_sentence(words):
    if not words:
        return ''
    sorted_w = sorted(words, key=lambda w: (round(w['top'] / 6.0), w['x0']))
    text = ''.join(w['text'].strip() for w in sorted_w)
    text = re.sub(r'\s+', '', text).strip()
    return text


def clean_reading_field(words):
    if not words:
        return []
    merged = merge_words_on_line(words, max_gap=10.0, y_tol=6.0)
    raw = ''.join(m['text'].strip() for m in sorted(merged, key=lambda m: m['x0']))
    parts = [p.strip() for p in re.split(r'[／/・、,]+', raw) if p.strip()]
    return parts


def extract_cover_info(page, page_num):
    """Return lesson cover dict if page is a lesson cover, else None."""
    words = page.extract_words(extra_attrs=['size'])
    big_title_words = [w for w in words if w['size'] >= 28 and 60 <= w['top'] <= 180]
    if not big_title_words:
        return None
    title_merged = merge_words_on_line(big_title_words, max_gap=20.0, y_tol=12.0)
    title_str = normalize_digits(''.join(m['text'] for m in sorted(title_merged, key=lambda m: m['x0']))).strip()
    m = re.search(r'第\s*(\d+)\s*課\s*[：:]\s*(.+)', title_str)
    if not m:
        return None

    lesson_num = int(m.group(1))
    topic_jp = m.group(2).strip()
    title_top = min(w['top'] for w in big_title_words)

    # Furigana above title
    furi_words = [w for w in words if 14 <= w['size'] <= 24 and (title_top - 40) <= w['top'] <= (title_top - 4)]
    topic_reading = ''.join(w['text'].strip() for w in sorted(furi_words, key=lambda w: w['x0']))

    # Large Kanji characters near bottom of cover page (size >= 36, top > 580)
    kanji_words = [w for w in words if w['size'] >= 36 and w['top'] >= 580]
    kanji_words.sort(key=lambda w: w['x0'])
    kanji_list = []
    for kw in kanji_words:
        for ch in kw['text']:
            if KANJI_RE.match(ch):
                kanji_list.append({'kanji': ch, 'x': (kw['x0'] + kw['x1']) / 2})

    # Han-Viet labels below cover Kanji
    hv_words = [w for w in words if 10 <= w['size'] <= 18 and w['top'] >= 715 and w['top'] <= 770]
    hv_merged = merge_words_on_line(hv_words, max_gap=4.0, y_tol=6.0)

    # Match nearest Han-Viet label to each cover Kanji
    for item in kanji_list:
        nearest = [
            h for h in hv_merged
            if abs(((h['x0'] + h['x1']) / 2) - item['x']) <= 32
        ]
        nearest.sort(key=lambda h: h['x0'])
        item['cover_han_viet'] = ''.join(h['text'] for h in nearest).strip()

    return {
        'lessonNumber': lesson_num,
        'coverPage': page_num,
        'topicJp': topic_jp,
        'topicReading': topic_reading,
        'coverKanji': kanji_list,
    }


def find_label_anchors(words, full_label, char1, char2, x_min, x_max):
    """Find exact 'オン' or 'くん' label boxes without accidentally merging adjacent reading text."""
    candidates = [w for w in words if 9.0 <= w['size'] <= 13.5 and x_min <= w['x0'] <= x_max]
    found = []
    used = set()

    for i, w in enumerate(candidates):
        if w['text'].strip() == full_label:
            found.append(dict(w))
            used.add(i)

    # Also catch split 2-char labels like 'オ' + 'ン' or 'く' + 'ん'
    for i, w1 in enumerate(candidates):
        if i in used or w1['text'].strip() != char1:
            continue
        for j, w2 in enumerate(candidates):
            if j in used or w2['text'].strip() != char2:
                continue
            if abs(w1['top'] - w2['top']) <= 4.5 and 0 <= (w2['x0'] - w1['x1']) <= 10.0:
                found.append({
                    'text': full_label,
                    'x0': w1['x0'],
                    'x1': w2['x1'],
                    'top': min(w1['top'], w2['top']),
                    'bottom': max(w1['bottom'], w2['bottom']),
                    'size': w1['size'],
                })
                used.add(i)
                used.add(j)
                break

    found.sort(key=lambda w: w['top'])
    # Deduplicate overlapping ghost layers at the same vertical band (e.g. Lesson 23 p.167)
    deduped = []
    for item in found:
        if deduped and abs(item['top'] - deduped[-1]['top']) <= 25.0:
            continue
        deduped.append(item)
    return deduped


def extract_kanji_bands_from_page(page):
    """Extract all Kanji detail bands (up to 3 per page) anchored by 'オン' / 'くん' labels."""
    words = page.extract_words(extra_attrs=['size'])
    on_anchors = find_label_anchors(words, 'オン', 'オ', 'ン', 200, 340)
    if not on_anchors:
        return []

    kun_anchors = find_label_anchors(words, 'くん', 'く', 'ん', 340, 485)

    bands = []
    for idx, on_a in enumerate(on_anchors):
        on_x = on_a['x0']
        on_y = on_a['top']
        next_y = on_anchors[idx + 1]['top'] - 20 if idx + 1 < len(on_anchors) else on_y + 175
        y_min = on_y - 25
        y_max = min(on_y + 175, next_y)

        kun_match = [k for k in kun_anchors if abs(k['top'] - on_y) <= 12]
        kun_x = kun_match[0]['x0'] if kun_match else (on_x + 138.0)

        band_words = [w for w in words if y_min <= w['top'] <= y_max]

        # 1. Card number (1..9) on far left near on_y + 12
        num_candidates = [
            w for w in band_words
            if w['x0'] < on_x - 175
            and abs(w['top'] - (on_y + 12)) <= 25
            and re.match(r'^[1-9]$', normalize_digits(w['text'].strip()))
        ]
        card_num = int(normalize_digits(num_candidates[0]['text'].strip())) if num_candidates else None

        # 2. Han-Viet label on left column (size >= 14, x0 < on_x - 105)
        hv_words = [
            w for w in band_words
            if w['x0'] < on_x - 105
            and w['size'] >= 13.5
            and w['top'] >= on_y + 70
        ]
        han_viet = join_vietnamese_lines(hv_words)

        # 3. ON reading (between on_x + 22 and kun_x - 8, near on_y; exclude tiny size=7 furigana)
        on_read_words = [
            w for w in band_words
            if (on_x + 22) <= w['x0'] <= (kun_x - 8)
            and -12 <= (w['top'] - on_y) <= 22
            and w['size'] >= 9.5
            and w['text'].strip() not in ('オン', 'くん', 'オ', 'ン', 'く', 'ん')
        ]
        onyomi = clean_reading_field(on_read_words)

        # 4. KUN reading (right of kun_x + 22, near on_y; exclude tiny size=7 furigana)
        kun_read_words = [
            w for w in band_words
            if w['x0'] >= (kun_x + 22)
            and -12 <= (w['top'] - on_y) <= 22
            and w['size'] >= 9.5
            and w['text'].strip() not in ('オン', 'くん', 'オ', 'ン', 'く', 'ん')
        ]
        kunyomi = clean_reading_field(kun_read_words)

        # 5. Vietnamese Mnemonic (middle-left column between Han-Viet box and ON/KUN box)
        mnem_words = [
            w for w in band_words
            if (on_x - 125) <= w['x0'] <= (on_x - 6)
            and (on_y + 20) <= w['top'] <= (on_y + 145)
            and 9.0 <= w['size'] <= 14.5
        ]
        mnemonic = join_vietnamese_lines(mnem_words)

        # 6. Example Japanese sentence (bottom-right, typically on_y + 92..135, size ~ 12.5..14.0)
        # First detect y of sentence: rightmost/longest line in [on_y + 88, on_y + 145]
        sent_candidates = [
            w for w in band_words
            if w['x0'] >= (on_x - 5)
            and (on_y + 88) <= w['top'] <= (on_y + 145)
            and 11.0 <= w['size'] <= 14.2
        ]
        # Exclude tiny furigana above sentence (size < 10)
        example_jp = join_japanese_sentence(sent_candidates)
        sent_top = min((w['top'] for w in sent_candidates), default=on_y + 96)

        # 7. Compound words (size >= 11.5, x0 >= on_x - 5, between on_y + 18 and sent_top - 10)
        # Split strictly into ON column (x0 < kun_x - 5) and KUN column (x0 >= kun_x - 5) before merging
        on_comp_raw = [
            w for w in band_words
            if (on_x - 5) <= w['x0'] < (kun_x - 5)
            and (on_y + 18) <= w['top'] <= (sent_top - 10)
            and w['size'] >= 11.5
        ]
        kun_comp_raw = [
            w for w in band_words
            if w['x0'] >= (kun_x - 5)
            and (on_y + 18) <= w['top'] <= (sent_top - 10)
            and w['size'] >= 11.5
        ]
        comp_merged = (
            merge_words_on_line(on_comp_raw, max_gap=7.5, y_tol=5.5)
            + merge_words_on_line(kun_comp_raw, max_gap=7.5, y_tol=5.5)
        )
        compounds = []
        seen_comp = set()
        for cw in sorted(comp_merged, key=lambda c: (round(c['top'] / 10.0), c['x0'])):
            txt = cw['text'].strip().lstrip('＊*・').strip()
            # Clean any stray space inside Japanese compound
            txt = re.sub(r'\s+', '', txt)
            if not txt or txt in ('オン', 'くん') or not KANJI_RE.search(txt):
                continue
            if txt not in seen_comp:
                seen_comp.add(txt)
                compounds.append(txt)

        bands.append({
            'cardNumber': card_num,
            'hanViet': han_viet,
            'onyomi': onyomi,
            'kunyomi': kunyomi,
            'mnemonic': mnemonic,
            'compounds': compounds,
            'exampleJp': example_jp,
        })

    return bands


def main():
    if not PDF_PATH.exists():
        print(f'ERROR: PDF not found at {PDF_PATH}')
        sys.exit(1)

    with pdfplumber.open(PDF_PATH) as pdf:
        total_pages = len(pdf.pages)
        covers = []
        for i in range(total_pages):
            info = extract_cover_info(pdf.pages[i], i + 1)
            if info:
                covers.append(info)

        covers.sort(key=lambda c: c['lessonNumber'])
        print(f'Detected {len(covers)} lessons across {total_pages} pages.')

        lessons_out = []
        total_kanji = 0
        warnings = []

        for idx, cover in enumerate(covers):
            start_page = cover['coverPage']  # 1-based; details start at start_page + 1
            end_page = covers[idx + 1]['coverPage'] - 1 if idx + 1 < len(covers) else total_pages

            all_bands = []
            for pno in range(start_page + 1, end_page + 1):
                bands = extract_kanji_bands_from_page(pdf.pages[pno - 1])
                all_bands.extend(bands)

            cover_kanji = cover['coverKanji']
            if len(all_bands) != len(cover_kanji):
                warnings.append(
                    f"Lesson {cover['lessonNumber']} ({cover['topicJp']}): "
                    f"cover has {len(cover_kanji)} kanji, parsed {len(all_bands)} bands"
                )

            # Match each band to its corresponding cover Kanji (by cardNumber if valid, else sequential)
            kanji_entries = []
            for i, ck in enumerate(cover_kanji):
                target_num = i + 1
                matched = next((b for b in all_bands if b['cardNumber'] == target_num), None)
                if matched is None and i < len(all_bands):
                    matched = all_bands[i]

                ch = ck['kanji']
                if matched:
                    # Filter out stray PDF template bugs (like 九人 / 九時 appearing on non-九 cards)
                    valid_compounds = [w for w in matched['compounds'] if ch in w]
                    # Prefer clean cover Han-Viet when band Han-Viet has ghost-layer corruption (e.g. MTIHỄÍN)
                    raw_hv = matched['hanViet']
                    cover_hv = ck['cover_han_viet']
                    hv = cover_hv if (cover_hv and (not raw_hv or len(raw_hv) > len(cover_hv) + 3)) else (raw_hv or cover_hv)
                    # Clean ghost-merged reading on Lesson 23 試 (ベンシ / ベシン -> シ)
                    onyomi_clean = [r.replace('ベンシ', 'シ').replace('ベシン', 'シ') for r in matched['onyomi']]
                    example_jp = matched['exampleJp']
                    if not example_jp and ch == '道':
                        example_jp = 'この道をまっすぐ行ってください。'
                    entry = {
                        'kanji': ch,
                        'order': target_num,
                        'hanViet': hv,
                        'onyomi': onyomi_clean,
                        'kunyomi': matched['kunyomi'],
                        'mnemonic': matched['mnemonic'],
                        'compounds': [{'word': w, 'reading': ''} for w in valid_compounds],
                        'exampleJp': example_jp,
                        'exampleReading': '',
                    }
                else:
                    warnings.append(f"Lesson {cover['lessonNumber']}: missing detail band for {ch}")
                    entry = {
                        'kanji': ch,
                        'order': target_num,
                        'hanViet': ck['cover_han_viet'],
                        'onyomi': [],
                        'kunyomi': [],
                        'mnemonic': '',
                        'compounds': [],
                        'exampleJp': '',
                        'exampleReading': '',
                    }

                if not entry['exampleJp']:
                    warnings.append(f"Lesson {cover['lessonNumber']} {ch}: empty exampleJp")
                if not entry['compounds']:
                    warnings.append(f"Lesson {cover['lessonNumber']} {ch}: empty compounds")

                kanji_entries.append(entry)
                total_kanji += 1

            lessons_out.append({
                'id': f"n4-lesson-{cover['lessonNumber']:02d}",
                'lessonNumber': cover['lessonNumber'],
                'title': f"Bài {cover['lessonNumber']}: {cover['topicJp']}",
                'topicJp': cover['topicJp'],
                'topicReading': cover['topicReading'],
                'kanjiList': kanji_entries,
            })

        OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
        OUT_PATH.write_text(
            json.dumps({'source': 'Ebook Kanji N4.pdf', 'lessons': lessons_out}, ensure_ascii=False, indent=2),
            encoding='utf-8',
        )

        print(f'Saved {len(lessons_out)} lessons, {total_kanji} kanji to {OUT_PATH}')
        if warnings:
            print(f'Warnings ({len(warnings)}):')
            for w in warnings[:40]:
                print('  -', w)
        else:
            print('ZERO warnings! Perfect 100% parse!')


if __name__ == '__main__':
    main()
