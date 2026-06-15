import express from 'express';
import { OpenAI } from 'openai';
import 'dotenv/config';

const app = express();
app.use(express.json());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Jednoduchý frontend přímo ze serveru, ať nemusíš řešit React
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="cs">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Customer Care AI Triage</title>
        <script src="https://cdn.tailwindcss.com"></script>
    </head>
    <body class="bg-gray-900 text-gray-100 min-h-screen p-8">
        <div class="max-w-6xl mx-auto">
            <h1 class="text-3xl font-bold mb-8 text-indigo-400">📩 AI Customer Care Triage</h1>
            
            <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div class="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
                    <h2 class="text-xl font-semibold mb-4 text-gray-300">Příchozí e-mail</h2>
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-400 mb-1">Odesílatel</label>
                        <input type="text" id="sender" value="Jan Novák (jan.novak@email.cz)" class="w-full bg-gray-700 border border-gray-600 rounded p-2 text-white">
                    </div>
                    <div class="mb-4">
                        <label class="block text-sm font-medium text-gray-400 mb-1">Text e-mailu</label>
                        <textarea id="emailBody" rows="8" class="w-full bg-gray-700 border border-gray-600 rounded p-2 text-white" placeholder="Sem vlož text e-mailu..."></textarea>
                    </div>
                    <button onclick="analyzeEmail()" id="btn" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded transition">
                        Analyzovat e-mail v AI 🚀
                    </button>
                </div>

                <div id="resultCard" class="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700 hidden">
                    <div class="flex justify-between items-center mb-4">
                        <h2 class="text-xl font-semibold text-gray-300">Karta zprávy (AI Výstup)</h2>
                        <div class="flex gap-2">
                            <span id="badgeCategory" class="px-3 py-1 rounded text-xs font-bold uppercase"></span>
                            <span id="badgePriority" class="px-3 py-1 rounded text-xs font-bold uppercase"></span>
                        </div>
                    </div>

                    <div id="tagsContainer" class="flex flex-wrap gap-2 mb-4"></div>

                    <div class="mb-4">
                        <h3 class="text-sm font-bold text-indigo-400 uppercase tracking-wider mb-1">AI Shrnutí</h3>
                        <p id="summaryText" class="text-gray-300 text-sm leading-relaxed bg-gray-700/50 p-3 rounded"></p>
                    </div>

                    <div class="mb-4">
                        <h3 class="text-sm font-bold text-amber-400 uppercase tracking-wider mb-1">TO-DO z pošty</h3>
                        <ul id="tasksList" class="space-y-2 text-sm text-gray-300 bg-gray-700/50 p-3 rounded"></ul>
                    </div>

                    <div>
                        <div class="flex justify-between items-center mb-1">
                            <h3 class="text-sm font-bold text-emerald-400 uppercase tracking-wider">Návrh odpovědi</h3>
                            <button onclick="copyReply()" class="text-xs bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded">Kopírovat</button>
                        </div>
                        <textarea id="replyText" rows="6" class="w-full bg-gray-700 text-gray-200 text-sm p-3 rounded border border-gray-600 leading-relaxed" readonly></textarea>
                    </div>
                </div>
            </div>
        </div>

        <script>
            async function analyzeEmail() {
                const btn = document.getElementById('btn');
                const resultCard = document.getElementById('resultCard');
                
                btn.disabled = true;
                btn.innerText = 'Chroustám data v AI...';
                resultCard.classList.add('hidden');

                try {
                    const res = await fetch('/api/analyze', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            emailBody: document.getElementById('emailBody').value,
                            sender: document.getElementById('sender').value
                        })
                    });
                    
                    const resData = await res.json();
                    if (!resData.success) throw new Error(resData.error);
                    
                    const data = resData.data;

                    // Barvy pro kategorie a priority
                    const pColors = { low: 'bg-green-900/50 text-green-300 border border-green-600', medium: 'bg-blue-900/50 text-blue-300 border border-blue-600', high: 'bg-orange-900/50 text-orange-300 border border-orange-600', urgent: 'bg-red-900/50 text-red-300 border border-red-600 animate-pulse' };
                    
                    // Naplnění UI daty
                    document.getElementById('badgeCategory').className = 'px-3 py-1 rounded text-xs font-bold uppercase bg-indigo-900/50 text-indigo-300 border border-indigo-600';
                    document.getElementById('badgeCategory').innerText = data.category;
                    
                    document.getElementById('badgePriority').className = 'px-3 py-1 rounded text-xs font-bold uppercase ' + (pColors[data.priority] || 'bg-gray-700');
                    document.getElementById('badgePriority').innerText = data.priority;

                    // Tags
                    const tagsContainer = document.getElementById('tagsContainer');
                    tagsContainer.innerHTML = '';
                    data.tags.forEach(t => {
                        const s = document.createElement('span');
                        s.className = 'bg-gray-700 text-gray-300 text-xs px-2 py-1 rounded border border-gray-600';
                        s.innerText = '#' + t;
                        tagsContainer.appendChild(s);
                    });

                    // Summary & Reply
                    document.getElementById('summaryText').innerText = data.ai_summary;
                    document.getElementById('replyText').value = data.suggested_reply;

                    // Úkoly
                    const tasksList = document.getElementById('tasksList');
                    tasksList.innerHTML = '';
                    if (data.extracted_tasks.length === 0) {
                        tasksList.innerHTML = '<li class="text-gray-500 italic">Žádné úkoly nebyly detekovány.</li>';
                    } else {
                        data.extracted_tasks.forEach(t => {
                            const li = document.createElement('li');
                            li.className = 'flex items-start gap-2';
                            const deadline = t.deadline ? \` 📅 \${t.deadline}\` : '';
                            const owner = t.owner ? \` 👤 \${t.owner}\` : '';
                            li.innerHTML = \`<input type="checkbox" class="mt-1"> <span>\${t.task}\${deadline}\${owner}</span>\`;
                            tasksList.appendChild(li);
                        });
                    }

                    resultCard.classList.remove('hidden');
                } catch (err) {
                    alert('Chyba: ' + err.message);
                } finally {
                    btn.disabled = false;
                    btn.innerText = 'Analyzovat e-mail v AI 🚀';
                }
            }

            function copyReply() {
                const copyText = document.getElementById('replyText');
                copyText.select();
                navigator.clipboard.writeText(copyText.value);
                alert('Odpověď zkopírována!');
            }
        </script>
    </body>
    </html>
  `);
});

// AI analýza e-mailu
app.post('/api/analyze', async (req, res) => {
  const { emailBody, sender } = req.body;

  if (!emailBody) {
    return res.status(400).json({ error: 'Chybí text e-mailu k analýze.' });
  }

  const systemPrompt = `
    Jsi špičkový asistent pro customer care. Tvým úkolem je analyzovat příchozí e-mail a vrátit JSON objekt splňující specifikaci.

    Pravidla pro pole JSONu:
    - category: Vyber jednu z: [objednávka, poptávka, reklamace, platba, AML/KYC, interní, newsletter podklad]. Pokud text obsahuje novinku, tip nebo info pro komunitu, dej "newsletter podklad".
    - priority: Vyber jednu z: [low, medium, high, urgent]. (Urgent dej při naštvaném tónu nebo hrozbě odchodu).
    - ai_summary: Stručné shrnutí (3 až 8 vět).
    - suggested_reply: Profesionální, empatická odpověď v jazyce, kterým je psaný e-mail.
    - extracted_tasks: Pole objektů pro úkoly. Každý objekt má: "task" (popis úkolu), "deadline" (YYYY-MM-DD nebo null), "owner" (jméno z textu, jinak null).
    - tags: Pole tagů, které se hodí (např. VIP, riziko, dodavatel, klient, follow-up).

    Odpověz POUZE validním JSONem.
  `;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: "json_object" },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Odesílatel: ${sender || 'Neznámý'}\n\nText:\n${emailBody}` }
      ],
    });

    const result = JSON.parse(response.choices[0].message.content);
    res.json({ success: true, data: result });

  } catch (error) {
    console.error('AI Error:', error);
    res.status(500).json({ success: false, error: 'AI analýza selhala.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Aplikace běží na http://localhost:${PORT}`));