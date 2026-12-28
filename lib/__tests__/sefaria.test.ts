import { describe, expect, it } from 'vitest';
import { toPlainText } from '../sefaria';

describe('text from Sefaria', () => {
  it('is joined from nested parts, without its tags', () => {
    expect(toPlainText([['<big>בְּ</big>רֵאשִׁית', 'בָּרָא'], 'אֱלֹהִים'])).toBe('בְּרֵאשִׁית בָּרָא אֱלֹהִים');
    expect(toPlainText(null)).toBe('');
  });

  it('has one space in place of space characters and line breaks', () => {
    expect(toPlainText('אֱלֹהִים&thinsp;<small>׀</small>&thinsp;לָאוֹר')).toBe('אֱלֹהִים ׀ לָאוֹר');
    expect(toPlainText('תרצח׃&nbsp;<span class="x">{ס}</span>&nbsp;&nbsp;&nbsp;לא')).toBe(
      'תרצח׃ {ס} לא',
    );
    expect(toPlainText('סוף<br>התחלה<br/>\nשוב<br>')).toBe('סוף התחלה שוב');
  });

  it('shows other encoded characters, and leaves unknown ones', () => {
    expect(toPlainText('רש&quot;י &amp; ר&#39; &#x5D0;')).toBe(`רש"י & ר' א`);
    expect(toPlainText('&lt;b&gt;')).toBe('<b>');
    expect(toPlainText('&unknown; &#99999999;')).toBe('&unknown; &#99999999;');
  });
});
