// Serverless proxy for remove.bg (uses server-side REMOVE_BG_API_KEY env var only)
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const apiKey = String(process.env.REMOVE_BG_API_KEY || '').trim();
    if (!apiKey) {
      return res.status(503).json({ error: 'Background removal service is not configured.' });
    }

    const { imageBase64 } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'Image data missing' });
    }

    const cleanBase64 = imageBase64.includes(',')
      ? imageBase64.split(',')[1].trim()
      : imageBase64.trim();

    if (!cleanBase64 || cleanBase64.length > 8 * 1024 * 1024) {
      return res.status(400).json({ error: 'Invalid or oversized image payload' });
    }

    const formData = new FormData();
    formData.append('image_file_b64', cleanBase64);
    formData.append('size', 'auto');
    formData.append('bg_color', '#FFFFFF');

    const response = await fetch('https://api.remove.bg/v1.0/removebg', {
      method: 'POST',
      headers: { 'X-Api-Key': apiKey },
      body: formData,
    });

    if (!response.ok) {
      return res.status(502).json({ error: 'Failed to process image' });
    }

    const imageBuffer = Buffer.from(await response.arrayBuffer());
    const processedImageBase64 = imageBuffer.toString('base64');

    return res.status(200).json({
      processedImage: `data:image/jpeg;base64,${processedImageBase64}`,
    });
  } catch (error) {
    console.error('Remove-BG serverless error:', error?.message || error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
