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

  it('throws a 503 once every attempt has failed', async () => {
    mockGenerateContent.mockRejectedValue(new Error('503'));

    await expect(generatePresentationOutline('seo', 3)).rejects.toMatchObject({ statusCode: 503 });
    expect(mockGenerateContent).toHaveBeenCalledTimes(3);
  });
});
