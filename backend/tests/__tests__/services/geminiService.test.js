const mockGenerateContent = jest.fn();

jest.mock('@google/genai', () => ({
  GoogleGenAI: jest.fn(() => ({ models: { generateContent: mockGenerateContent } })),
}));
jest.mock('../../../src/utils/logger', () => ({ error: jest.fn(), warn: jest.fn(), info: jest.fn() }));

process.env.GEMINI_API_KEY = 'test-key';
const { generatePresentationOutline } = require('../../../src/services/geminiService');

const reply = { text: JSON.stringify({ title: 'SEO', slides: [{ type: 'qna', question: 'Ask' }] }) };

describe('generatePresentationOutline', () => {
  beforeEach(() => mockGenerateContent.mockReset());

  it('falls back to the next model when the primary is overloaded', async () => {
    mockGenerateContent.mockRejectedValueOnce(new Error('503')).mockResolvedValueOnce(reply);

    const result = await generatePresentationOutline('seo', 3);

    expect(result.title).toBe('SEO');
    expect(mockGenerateContent.mock.calls[1][0].model).toBe('gemini-flash-lite-latest');
  });

  it('falls back when the reply is truncated JSON', async () => {
    mockGenerateContent.mockResolvedValueOnce({ text: '{"title":' }).mockResolvedValueOnce(reply);

    await expect(generatePresentationOutline('seo', 3)).resolves.toMatchObject({ title: 'SEO' });
  });

  it('fills in the fields the editor requires before saving', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        slides: [
          { type: 'scales', question: 'Rate us', statements: [' Easy to use ', 'Fast'] },
          { type: 'scales', question: 'How confident are you?' },
          { type: 'text', question: 'Welcome' },
        ],
      }),
    });

    const { slides } = await generatePresentationOutline('seo', 3);

    expect(slides[0].statements).toEqual(['Easy to use', 'Fast']);
    expect(slides[1].statements).toEqual(['How confident are you?']);
    expect(slides[2].textContent).toBe('Welcome');
  });

  it('throws a 503 once every attempt has failed', async () => {
    mockGenerateContent.mockRejectedValue(new Error('503'));

    await expect(generatePresentationOutline('seo', 3)).rejects.toMatchObject({ statusCode: 503 });
    expect(mockGenerateContent).toHaveBeenCalledTimes(3);
  });
});
