import { generateSignatureHTML } from '../../lib/html-generator';
import {
  verticalConfig,
  horizontalConfig,
  hybridConfig,
  twoColumnConfig,
  cardConfig,
} from './fixtures';

describe('Golden HTML Snapshots', () => {
  it('vertical layout snapshot', () => {
    expect(generateSignatureHTML(verticalConfig).html).toMatchSnapshot();
  });

  it('horizontal layout snapshot', () => {
    expect(generateSignatureHTML(horizontalConfig).html).toMatchSnapshot();
  });

  it('hybrid layout snapshot', () => {
    expect(generateSignatureHTML(hybridConfig).html).toMatchSnapshot();
  });

  it('two-column layout snapshot', () => {
    expect(generateSignatureHTML(twoColumnConfig).html).toMatchSnapshot();
  });

  it('card layout snapshot', () => {
    expect(generateSignatureHTML(cardConfig).html).toMatchSnapshot();
  });
});
