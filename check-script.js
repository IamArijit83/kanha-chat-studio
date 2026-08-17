// Checks an episode script the way the Studio's Validate + Script-stats do,
// without needing the app open. Useful for a script that just came back from an
// outside AI, before spending time setting up Cast and Chats.
//
// Run: node check-script.js episodes/EP-S-0001-guddu-ka-packet.txt
//
// It cannot know your real Cast, so it assumes the cast and chat named in the
// script's own header exist and contain every speaker the script uses. That means
// it catches grammar, timing and register problems — but a name you spelled
// differently in the Cast tab will still only surface in the app's Validate.

const fs = require('fs');
const Parser = require('./js/parser.js');
const Timeline = require('./js/timeline.js');

const file = process.argv[2];
if (!file) {
  console.error('Usage: node check-script.js <script file>');
  process.exit(1);
}
const text = fs.readFileSync(file, 'utf8');

// Build the cast/chat this script says it needs, from the script itself.
const pre = Parser.parseLines(text);
// The app matches speaker names case-insensitively, so MONTU: and @self Montu are
// one person. Keep the first spelling seen — @self/@chat casing wins, since that's
// what the owner will type into the Cast tab.
const speakers = new Map();
function addSpeaker(name) {
  if (name && !speakers.has(name.toLowerCase())) speakers.set(name.toLowerCase(), name);
}
addSpeaker(pre.header.self);
pre.statements.forEach(st => addSpeaker(st.who));

const contacts = [...speakers.values()].map((name, i) => ({
  id: 'c' + i, name, about: '', avatarType: 'morpankh', avatarValue: ''
}));
const selfContact = contacts.find(c => c.name.toLowerCase() === (pre.header.self || '').toLowerCase()) || contacts[0];
const chatName = pre.header.chat || pre.header.group;
const chats = chatName ? [{
  id: 'chat1',
  type: pre.header.group ? 'group' : 'dm',
  name: chatName,
  memberIds: contacts.map(c => c.id),
  wallpaper: 'default'
}] : [];

// The app auto-picks a contact named "Kanha" as the disciplined voice, so mirror that.
const kanha = contacts.find(c => c.name.toLowerCase() === 'kanha');

const media = new Set();
pre.statements.forEach(st => { if (st.filename) media.add(st.filename); });

const v = Parser.validate(text, {
  contacts,
  chats,
  settings: { selfContactId: selfContact ? selfContact.id : null, speed: 1 },
  registerLintContactId: kanha ? kanha.id : null,
  mediaFilenames: [...media]   // assume media is uploaded; the app checks for real
});

console.log(file);
console.log('  chat: ' + (chatName || '(none)') + '   self: ' + (pre.header.self || '(none)'));
console.log('  cast needed: ' + contacts.map(c => c.name).join(', '));
if (media.size) console.log('  media needed: ' + [...media].join(', '));

if (!v.valid) {
  console.log('\nINVALID — fix these lines:');
  v.errors.forEach(e => console.log('  line ' + e.line + ': ' + e.message));
  process.exit(1);
}
console.log('\nVALID');

v.warnings.forEach(w => console.log('  warning, line ' + w.line + ': ' + w.message));

const tl = Timeline.compile(v, { speed: 1 });
const secs = tl.durationMs / 1000;
const bubbles = tl.events.filter(e => e.type === 'bubble-in');
console.log('  runtime: ' + secs.toFixed(1) + 's at 1x' + (secs > 180 ? '   ** over the 3-minute Shorts/Reels limit **' : ''));
console.log('  messages: ' + bubbles.length +
  ' (' + bubbles.filter(m => m.dir === 'out').length + ' out, ' +
  bubbles.filter(m => m.dir === 'in').length + ' in)');
console.log('  clock: ' + bubbles[0].clock + ' -> ' + bubbles[bubbles.length - 1].clock);
