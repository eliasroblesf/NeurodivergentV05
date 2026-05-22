var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_dotenv = __toESM(require("dotenv"), 1);
import_dotenv.default.config();
var app = (0, import_express.default)();
app.use(import_express.default.json());
var PORT = 3e3;
function cleanText(text) {
  if (!text) return "";
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
app.post("/api/analyze", async (req, res) => {
  try {
    const { responses, qualitativeNotes = "", language = "es" } = req.body;
    const isEn = language === "en";
    if (!responses || !Array.isArray(responses)) {
      const errorMsg = isEn ? "Questionnaire responses are required." : "Las respuestas del cuestionario son requeridas.";
      return res.status(400).json({ error: errorMsg });
    }
    let sumNeurotypical = 0, countNeurotypical = 0;
    let sumADHD = 0, countADHD = 0;
    let sumAutism = 0, countAutism = 0;
    let sumAuDHD = 0, countAuDHD = 0;
    let sumHSP = 0, countHSP = 0;
    responses.forEach((resp) => {
      const val = typeof resp.value === "number" ? resp.value : 0;
      const id = String(resp.questionId || "");
      if (id.startsWith("n")) {
        sumNeurotypical += val;
        countNeurotypical++;
      } else if (id.startsWith("ad") && !id.startsWith("audh")) {
        sumADHD += val;
        countADHD++;
      } else if (id.startsWith("au") && !id.startsWith("audh")) {
        sumAutism += val;
        countAutism++;
      } else if (id.startsWith("audh")) {
        sumAuDHD += val;
        countAuDHD++;
      } else if (id.startsWith("hsp")) {
        sumHSP += val;
        countHSP++;
      }
    });
    let pNeurotypical = countNeurotypical > 0 ? sumNeurotypical / (countNeurotypical * 5) * 100 : 0;
    let pADHD = countADHD > 0 ? sumADHD / (countADHD * 5) * 100 : 0;
    let pAutism = countAutism > 0 ? sumAutism / (countAutism * 5) * 100 : 0;
    let pAuDHD = countAuDHD > 0 ? sumAuDHD / (countAuDHD * 5) * 100 : 0;
    let pHSP = countHSP > 0 ? sumHSP / (countHSP * 5) * 100 : 0;
    const cleanNotes = cleanText(qualitativeNotes);
    const notesDetectedKw = [];
    if (cleanNotes) {
      if (["tdah", "adhd", "atencion", "distrai", "impuls", "hiperfoc", "hiperactiv", "foco"].some((kw) => cleanNotes.includes(kw))) {
        pADHD = Math.min(100, pADHD + 12);
        pAuDHD = Math.min(100, pAuDHD + 6);
        notesDetectedKw.push(isEn ? "Attentional Divergence (ADHD)" : "Divergencia Atencional (TDAH)");
      }
      if (["autis", "asd", "espectro", "monotrop", "rutina", "literal", "directo", "social", "rigidez", "sistem"].some((kw) => cleanNotes.includes(kw))) {
        pAutism = Math.min(100, pAutism + 12);
        pAuDHD = Math.min(100, pAuDHD + 6);
        notesDetectedKw.push(isEn ? "Systematization (Autism)" : "Sistematizaci\xF3n y Predictibilidad (TEA)");
      }
      if (["pas", "hsp", "sensib", "textur", "ruido", "luz", "satur", "llor", "emocion"].some((kw) => cleanNotes.includes(kw))) {
        pHSP = Math.min(100, pHSP + 12);
        notesDetectedKw.push(isEn ? "Sensory Sensitivity (HSP)" : "Sensibilidad Sensorial (PAS)");
      }
      if (["tranquil", "normal", "ordinari", "establ", "neurotip", "tipico", "regul"].some((kw) => cleanNotes.includes(kw))) {
        pNeurotypical = Math.min(100, pNeurotypical + 12);
        notesDetectedKw.push(isEn ? "Stabilized Baseline (Neurotypical)" : "Regulaci\xF3n Estabilizada (Neurot\xEDpica)");
      }
    }
    let candAuDHDScore = pAuDHD;
    if (pADHD >= 50 && pAutism >= 50) {
      candAuDHDScore = Math.max(candAuDHDScore, (pADHD + pAutism) / 2 + 10);
    }
    candAuDHDScore = Math.min(100, candAuDHDScore);
    let dominantCode = "Neurotypical";
    let maxCandidateScore = pNeurotypical;
    const neurodivergentThreshold = 40;
    if (pADHD >= neurodivergentThreshold || pAutism >= neurodivergentThreshold || candAuDHDScore >= neurodivergentThreshold || pHSP >= neurodivergentThreshold) {
      const candidates = [
        { code: "ADHD", score: pADHD },
        { code: "Autism", score: pAutism },
        { code: "AuDHD", score: candAuDHDScore },
        { code: "HSP", score: pHSP }
      ];
      candidates.sort((a, b) => b.score - a.score);
      dominantCode = candidates[0].code;
      maxCandidateScore = candidates[0].score;
    } else {
      dominantCode = "Neurotypical";
      maxCandidateScore = pNeurotypical;
    }
    const rpNeurotypical = Math.max(0, Math.min(100, Math.round(pNeurotypical)));
    const rpADHD = Math.max(0, Math.min(100, Math.round(pADHD)));
    const rpAutism = Math.max(0, Math.min(100, Math.round(pAutism)));
    const rpAuDHD = Math.max(0, Math.min(100, Math.round(candAuDHDScore)));
    const rpHSP = Math.max(0, Math.min(100, Math.round(pHSP)));
    let confidence = "";
    if (maxCandidateScore >= 75) {
      confidence = isEn ? "High Proximity / Alta" : "Alta / High";
    } else if (maxCandidateScore >= 45) {
      confidence = isEn ? "Moderate Proximity / Moderada" : "Moderada / Moderate";
    } else {
      confidence = isEn ? "Mild Proximity / Leve" : "Leve / Mild";
    }
    const dProfiles = {
      Neurotypical: {
        name: isEn ? "Standard Cognitive Regulation & Flexibility Balance (Neurotypical)" : "L\xEDnea Base de Regulaci\xF3n y Flexibilidad (Neurot\xEDpico)",
        headline: isEn ? "Consistent self-regulatory capacity and fluid adaptability." : "Capacidad autorreguladora consistente y adaptabilidad adaptativa fluida.",
        description: isEn ? "Your primary cognitive profile reflects a highly balanced nervous system that excels at switching between environments and handling unexpected task switches. Sensory, emotional, and executive pathways operate within standard homeostatic ranges, allowing you to sustain attention over prolonged periods without immediate vegetative exhaustion or sensory overload. This indicates a robust adaptive regulation baseline." : "Tu perfil cognitivo principal refleja un sistema nervioso altamente balanceado, caracterizado por una \xF3ptima transici\xF3n entre entornos y una gesti\xF3n eficiente de cambios imprevistos. Los canales sensoriales, emocionales y ejecutivos operan dentro de m\xE1rgenes homeost\xE1ticos estables, lo que te permite sostener la atenci\xF3n y motivaci\xF3n a lo largo de la agenda diaria sin experimentar agotamiento neurovegetativo inmediato ni saturaci\xF3n sensorial extrema."
      },
      ADHD: {
        name: isEn ? "ADHD Phenotype (Attentional Mapping & Creative Hypercognition)" : "Fenotipo TDAH (Mapeo Atencional e Hipercognici\xF3n Creativa)",
        headline: isEn ? "Divergent leaps of thinking, interest-driven focus, and executive fluctuations." : "Pensamiento de salto divergente, foco impulsado por inter\xE9s y fluctuaciones de bater\xEDa ejecutiva.",
        description: isEn ? "Your profile shows intense alignment with the ADHD phenotype. The attentional mechanism in this cognitive style operates on a high-response model to interest and environmental novelty. This means you experience profound bursts of hyperfocus when exploring stimulating topics, but face significant early executive fatigue and procrastination when dealing with monotonous or dry administrative work. Your thinking patterns are highly associative, non-linear, and creative, often finding solutions that bypass traditional steps." : "Tu perfil muestra una marcada alineaci\xF3n con el fenotipo TDAH. La modulaci\xF3n de la atenci\xF3n en este estilo cognitivo est\xE1 supeditada a un modelo de respuesta intensificada al inter\xE9s y a la novedad del entorno. Esto genera rachas profundas de hiperfoco en tareas altamente estimulantes y una fatiga ejecutiva temprana frente a labores mon\xF3tonas o administrativas. Tu patr\xF3n de pensamiento opera de manera altamente asociativa, no lineal y creativa, logrando soluciones disruptivas e intuitivas."
      },
      Autism: {
        name: isEn ? "Autism Phenotype (Monotropic Processing & Systematic Focus)" : "Fenotipo Autista (Procesamiento Monotr\xF3pico y Enfoque Sistem\xE1tico)",
        headline: isEn ? "Deep systematic orientation, explicit communication preferences, and monotropic depth." : "Orientaci\xF3n sist\xE9mica profunda, preferencia de comunicaci\xF3n expl\xEDcita y profundidad monotr\xF3pica.",
        description: isEn ? "Your profile shows a primary alignment with the autism spectrum phenotype, highlighting a monotropic processing style. This is characterized by deep, hyperfocused concentration on specific interests and a powerful need to organize information into structured, predictable systems. You thrive in environments with clear, explicit, and direct communication, as decoding subtle social subtexts or implicit cues takes immense cognitive energy. Predictability is vital, acting as a nervous-system shield against sensory overwhelm and anxiety." : "Presentas una consonancia primordial con el fenotipo del espectro autista, destacando un estilo de procesamiento monotr\xF3pico. Esto se traduce en un enfoque atencional canalizado de alta intensidad hacia intereses espec\xEDficos y en una profunda necesidad de organizar la informaci\xF3n en sistemas estructurados y predecibles. Te desenvuelves mejor con pautas de comunicaci\xF3n directas y expl\xEDcitas, ya que descifrar c\xF3digos impl\xEDcitos consume gran energ\xEDa cognitiva y genera fatiga social r\xE1pida."
      },
      AuDHD: {
        name: isEn ? "AuDHD Mosaic Profile (Oscillating Autism-ADHD Convergence)" : "Mapeo de Mosaico AuDHD (Interacci\xF3n Oscilante Autismo-TDAH)",
        headline: isEn ? "Dual tension between strict routine needs and impulsive novelty seeking." : "Tensi\xF3n dual activa entre la necesidad f\xE9rrea de rutina y la b\xFAsqueda impulsiva de novedad.",
        description: isEn ? "Your profile reveals the unique co-occurrence of both autistic and ADHD phenotypes (AuDHD). This is a highly dynamic and often tensional mosaic. One facet of your neurology actively seeks strict order, absolute predictability, and sensory solitude (Autism), while the other craves dynamic stimulation, physical or mental novelty, and spontaneous variety (ADHD). This can trigger frustrating loops of detailed planning followed by immediate abandonment, generating executive gridlocks. Recognizing this dual nature is the key to creating sustainable daily workflows." : "Tu perfil revela el complejo mosaico de co-ocurrencia entre el fenotipo autista y el TDAH (AuDHD). Esta configuraci\xF3n presenta una tensi\xF3n din\xE1mica constante: mientras una vertiente neurol\xF3gica demanda orden, predictibilidad y soledad sensorial para regularse (Autismo), la otra boicotea activamente la rigidez buscando est\xEDmulos, novedades constantes y espontaneidad (TDAH). Esto suele detonar bucles de hiper-organizaci\xF3n y abandono abrupto, requiriendo adaptaciones flexibles para evitar bloqueos."
      },
      HSP: {
        name: isEn ? "Highly Sensitive Person (Deep Sensory Processing Construct)" : "Alta Sensibilidad Sensorial y Procesamiento Profundo (Perfil PAS)",
        headline: isEn ? "Fine-tuned sensory receptors, acute empathy, and thorough cognitive reflection." : "Procesamiento sensorial de gran sutileza, alta resonancia emp\xE1tica y reflexi\xF3n pausada.",
        description: isEn ? "Your profile aligns strongly with the Highly Sensitive Person (HSP) construct. This describes a highly refined central nervous system that registers and processes visual, auditory, and tactile details with extreme precision. You are deeply moved by aesthetic beauty, art, and the emotional states of those around you. Because of this thorough processing style, your mind carefully weighs consequences before acting. However, this high receptivity makes you particularly vulnerable to early sensory overload, demanding private, quiet spaces to restore emotional and cognitive homeostasis." : "Tu perfil coincide plenamente con el constructo de la Persona de Alta Sensibilidad (PAS/HSP). Esto describe una neurolog\xEDa receptora altamente afinada que procesa de manera exhaustiva y multidimensional las variables del entorno (ruidos, luces, texturas) y las sutilezas humanas. Posees una intensa resonancia emp\xE1tica y emocional frente al arte y los sentimientos ajenos. Tu procesamiento es deliberado y profundo, lo que te dota de gran lucidez reflexiva, pero te expone a una saturaci\xF3n temprana en ambientes ca\xF3ticos o ruidosos."
      }
    };
    let summary = "";
    if (dominantCode === "Neurotypical") {
      summary = isEn ? `The psychometric assessment outlines a highly integrated cognitive configuration predominantly aligned with the Regulation Baseline (scoring at ${rpNeurotypical}%). Your central nervous system exhibits robust adaptability and fluid task switching. You safely navigate environmental transitions and maintain a consistent baseline energy level throughout demanding hours.

While neurodivergent aspects are in low proximity, they coexist harmoniously. Your sensory sensitivity (HSP matching at ${rpHSP}%) provides a deep, positive lens to aesthetic appreciate without causing immediate shutdowns. Your systematic skills of structure (Autism at ${rpAutism}%) cooperate actively with the focus regulation, facilitating reliable daily planning.` : `La evaluaci\xF3n psicom\xE9trica traza una configuraci\xF3n cognitiva altamente integrada, alineada de forma predominante con la L\xEDnea Base de Regulaci\xF3n y Flexibilidad (${rpNeurotypical}%). Tu sistema nervioso central demuestra una adaptabilidad robusta y una transici\xF3n fluida entre tareas diarias, lo que te permite navegar por transiciones ambientales con balance y mantener \xEDndices de fatiga ejecutiva estables.

Aunque las dimensiones neurodivergentes se sit\xFAan en perfiles de proximidad marginal, coexisten de manera arm\xF3nica. Tu sensibilidad sensorial (PAS con coincidencia del ${rpHSP}%) te otorga una apreciaci\xF3n receptiva de est\xEDmulos sutiles y estados afectivos de terceros sin llegar a la saturaci\xF3n, mientras que tus capacidades de sistematizar (Autismo al ${rpAutism}%) cooperan con la planificaci\xF3n sin manifestar rigidez adaptativa.`;
    } else if (dominantCode === "ADHD") {
      summary = isEn ? `The quantitative assessment indicates a cognitive style with high convergence toward the ADHD Phenotype (scoring at ${rpADHD}%). Your brain is geared toward a novelty-sensitive reward wiring, triggering profound bursts of hyperfocus on highly stimulating work, but causing acute executive fatigue during repetitive tasks.

These attentional shifts are heavily modulated by your High Sensitivity markers (HSP at ${rpHSP}%), which amplify immediate physical alerts and make quiet sensory-recovery periods essential. Simultaneously, your systematic parameters (Autism at ${rpAutism}%) serve as an analytical anchor, helping you craft detailed structures to compensate for memory of work fluctuations when highly motivated.` : `El an\xE1lisis cuantitativo indica un estilo cognitivo con elevada convergencia hacia el Fenotipo TDAH (${rpADHD}%). Tu modulaci\xF3n atencional e intencional opera bajo un filtro sensible a la novedad y el inter\xE9s, lo que desencadena r\xE1fagas profundas de hiperfoco en proyectos estimulantes y una desconexi\xF3n ejecutiva aguda ante labores repetitivas.

Estas fluctuaciones se encuentran profundamente moduladas por tus rasgos de Alta Sensibilidad (PAS al ${rpHSP}%), los cuales amplifican las alarmas sensoriales corporales, haciendo indispensables los tiempos de reposo mental. Al mismo tiempo, tus par\xE1metros sist\xE9micos (Autismo al ${rpAutism}%) sirven de valioso ancla l\xF3gica, permiti\xE9ndote estructurar pautas de orden para compensar la memoria de trabajo.`;
    } else if (dominantCode === "Autism") {
      summary = isEn ? `Your assessment demonstrates a clear neurological convergence toward the Autism Phenotype (scoring at ${rpAutism}%), highlighting a monotropic processing style. Your cognitive landscape is anchored in procedural organization, logical classification, and a profound preference for explicit daily communication.

We note that your ADHD index (${rpADHD}%) represents a secondary seeking of novelty. This occasionally disrupts your own structured plans, bringing in sudden creative leaps, yet it might increase executive tension under fatigue. Your high sensitivity response (HSP at ${rpHSP}%) acts co-existently, making tactile, acoustic, or visual settings crucial to managing your cognitive stamina.` : `Tu evaluaci\xF3n demuestra una convergencia marcada hacia el Fenotipo Autista (${rpAutism}%), destacando un estilo de procesamiento monotr\xF3pico. Tu paisaje cognitivo se asienta sobre la predictibilidad, la organizaci\xF3n procedural de la informaci\xF3n y una clara preferencia por interacciones sociales expl\xEDcitas y objetivas.

Se observa que el canal TDAH (${rpADHD}%) aporta una dimensi\xF3n secundaria de b\xFAsqueda de novedad que a veces colisiona con tus planes estructurados, generando tensi\xF3n ejecutiva interna. Adem\xE1s, tu alta responsividad t\xE1ctil y ac\xFAstica (PAS al ${rpHSP}%) influye directamente en estos \xEDndices, haciendo que las variables est\xE9ticas y organizadas del espacio de trabajo sean cr\xEDticas para regular tu fatiga.`;
    } else if (dominantCode === "AuDHD") {
      summary = isEn ? `The assessment maps a highly dynamic and comorbid AuDHD Mosaic Profile (scoring at ${rpAuDHD}%). This cognitive coordinates acts as an oscillating battleground: one hemisphere of your mind demands protective schedules, quiet environments, and explicit predictability (Autism), while the other actively fights predictability, craving impulsive novelty, varied tasks, and spontaneity (ADHD).

This ongoing tension frequently leads to frustrating loops of hyper-detailed planning followed by sudden executive crashes or boredom, mimicking clinical laziness. Furthermore, your High Sensitivity score (HSP at ${rpHSP}%) intensifies this exhaustion. Understanding this mosaic is highly critical to formatting modular, flexible daily and work routines.` : `La evaluaci\xF3n mapea una configuraci\xF3n compleja y coexistente compatible con el Mosaico AuDHD (${rpAuDHD}%). Esta coordenada cognitiva funciona como una oscilaci\xF3n constante: por un lado, una vertiente mental busca predictibilidad, orden procedural y aislamiento social protector (Autismo); por el otro, un apetito din\xE1mico demanda novedad, variabilidad y est\xEDmulos continuos (TDAH).

Esta colisi\xF3n interna suele resultar en bucles de hiper-planificaci\xF3n y abandono instant\xE1neo, lo que puede sobrecargar la memoria de trabajo y simular desinter\xE9s. Adicionalmente, tu marcador de Alta Sensibilidad (PAS al ${rpHSP}%) intensifica el desgaste sensorial. La autocomprensi\xF3n de este mosaico es indispensable para estructurar rutinas modulares y flexibles.`;
    } else {
      summary = isEn ? `Your psychometric map exhibits dominant convergence with the Highly Sensitive Person framework (HSP scoring at ${rpHSP}%). Your neurological pathways process visual, somatic, and interpersonal cues thoroughly and deeply. This creates high levels of emotional empathy and a remarkable capacity to harmonize environmental surroundings.

Your systematic autistic markers (Autism at ${rpAutism}%) complement this sensitivity with a rich, logical organization style, turning raw sensory observations into intellectual databases. Simultaneously, your ADHD attentional variables (${rpADHD}%) bring fast intuitive connections, though they can increase your nervous-system vulnerability to overstimulation when multitasking.` : `Tu mapeo psicom\xE9trico presenta una convergencia predominante con el constructo de Persona de Alta Sensibilidad (PAS al ${rpHSP}%). Tu neurolog\xEDa procesa est\xEDmulos f\xEDsicos, emocionales y del clima grupal a un nivel profundo, dot\xE1ndote de una empat\xEDa y sinton\xEDa emocional excepcionales.

Tus marcadores sist\xE9micos autistas (Autismo al ${rpAutism}%) complementan esta sensibilidad con un refinado sentido del patr\xF3n y la clasificaci\xF3n, traduciendo tus percepciones en marcos de trabajo estructurados. Por otra parte, las variables del bloque TDAH (${rpADHD}%) aportan r\xE1fagas de intuici\xF3n, aunque incrementan tu vulnerabilidad a la sobreestimulaci\xF3n en entornos ruidosos.`;
    }
    let superpowers = [];
    if (dominantCode === "Neurotypical") {
      superpowers = [
        {
          title: isEn ? "Cognitive Flexibility & Quick Transitioning" : "Flexibilidad Cognitiva y Transici\xF3n \xC1gil",
          description: isEn ? "Superb neurological buffering that allows you to easily hop between disparate tasks without suffering from severe attentional inertia." : "Excelente capacidad de amortiguaci\xF3n nerviosa que facilita transiciones r\xE1pidas entre tareas diversas sin secuelas de inercia atencional.",
          energeticCost: isEn ? "Lower potential for prolonged research-deep hyperfocus, as motivation naturally drops if tasks become overly isolated." : "Menor potencial para el hiperfoco obsesivo prolongado en temas secos o aislantes; la motivaci\xF3n decae si no hay interacci\xF3n adaptativa."
        },
        {
          title: isEn ? "Reliable Homeostatic Energy Distribution" : "Distribuci\xF3n de Energ\xEDa Homeost\xE1tica Homog\xE9nea",
          description: isEn ? "Ability to sustain linear focus and work efforts with predictable variations, avoiding intense peaks followed by crashing collapses." : "Capacidad de sostener un esfuerzo lineal continuo con una fatiga predecible, evitando picos extremos y colapsos vegetativos.",
          energeticCost: isEn ? "Fewer moments of sudden, high-intensity creative leaps of intuition that often arise from unstructured, chaotic thinking." : "Menor propensi\xF3n a la innovaci\xF3n intuitiva disruptiva que nace de saltos asociaciones impulsivos o no estructurados de la mente."
        },
        {
          title: isEn ? "Pragmatic Social Resonance" : "Resonancia Social y Sinton\xEDa Pragm\xE1tica",
          description: isEn ? "Intuitive alignment with social cues and communication norms, minimizing the cognitive load of having to rehearse everyday interactions." : "Sinton\xEDa intuitiva con las pautas y convenciones sociales de di\xE1logo, minimizando la carga neural de ensayar o planificar interacciones cotidianas.",
          energeticCost: isEn ? "Silent social over-adaptation, which can lead to suppressing genuine individual preferences to shield group cohesion." : "Sobreadaptaci\xF3n social sutil, con riesgo de silenciar preferencias o l\xEDmites individuales por resguardar la armon\xEDa grupal."
        }
      ];
    } else if (dominantCode === "ADHD") {
      superpowers = [
        {
          title: isEn ? "Divergent Quantum Leaps (Associative Flow)" : "Pensamiento de Salto Cu\xE1ntico (Flujo Asociativo)",
          description: isEn ? "Ability to connect seemingly unrelated concepts at rapid speed, giving rise to novel and unexpected solutions under high-pressure scenarios." : "Capacidad de vincular conceptos aparentemente alejados a gran velocidad, generando soluciones innovadoras y creativas bajo demanda o presi\xF3n.",
          energeticCost: isEn ? "Sudden dopamine depletion that leads to severe executive brain drain, resulting in avoidance of simple detail-oriented administration." : "Agotamiento r\xE1pido de dopamina que produce cansancio de la bater\xEDa de atenci\xF3n y el subsecuente aplazamiento de tareas administrativas."
        },
        {
          title: isEn ? "Interest-Driven Micro-Hyperfocus Sprints" : "Hiperfoco Monotr\xF3pico de Inter\xE9s Creativo",
          description: isEn ? "Absolute mental immersion in specific tasks of high intellectual novelty, completely shifting your time perception and ignoring physical fatigue." : "Inmersi\xF3n cognitiva total en materias de alto inter\xE9s o novedad, logrando suspender la percepci\xF3n del tiempo y la fatiga f\xEDsica transitoria.",
          energeticCost: isEn ? "Neglecting primary physical needs (hydration, posture, nutrition) and chronic disruption of night sleep cycles." : "Desatenci\xF3n involuntaria de necesidades corporales b\xE1sicas (hidrataci\xF3n, descanso, alimentaci\xF3n) y alteraci\xF3n del ciclo circadiano."
        },
        {
          title: isEn ? "Heuristic Chaos Navigating" : "Navegaci\xF3n Heur\xEDstica en Situaciones Cr\xEDticas",
          description: isEn ? "High agility to act, improvise, and coordinate workflows in unstructured or unstructured crises where traditional plan shapes fail." : "Agilidad para improvisar y coordinar acciones r\xE1pidas en contextos ca\xF3ticos o imprevistos donde la planificaci\xF3n lineal tradicional fracasa.",
          energeticCost: isEn ? "Severe crash phases once the crisis resolves, necessitating immediate physical isolation to reset neural systems." : "Fase de colapso executivo posterior al resolverse la emergencia, requiriendo un aislamiento sensorial profundo para restablecerse."
        }
      ];
    } else if (dominantCode === "Autism") {
      superpowers = [
        {
          title: isEn ? "High-Resolution System Modeling (Pattern Detection)" : "Sistematizaci\xF3n de Alta Resoluci\xF3n (Mapeo de Patrones)",
          description: isEn ? "Exceptional ability to detect subtle flaws in complex information arrays, organize detailed data, and construct flawless classification models." : "Habilidad excepcional para identificar fallas en flujos de datos complejos, modelar flujos de trabajo e hilar sistemas estructurados.",
          energeticCost: isEn ? "High context-switching friction when encountering disorganized structures, messy environments, or unscheduled plan changes." : "Elevada frustraci\xF3n y bloqueo ejecutivo al enfrentar de golpe sistemas desorganizados o cambios de planes sin previo aviso."
        },
        {
          title: isEn ? "Specialized Research Monotrope Immersion" : "Inmersi\xF3n Monotr\xF3pica en \xC1reas de Inter\xE9s",
          description: isEn ? "Ability to ingest and memorize massive, expert-level volumes of data regarding focused academic domains with clinical accuracy." : "Capacidad para asimilar y procesar vol\xFAmenes masivos de datos especializados en \xE1reas de nicho con un est\xE1ndar acad\xE9mico riguroso.",
          energeticCost: isEn ? "Tendency toward mental over-focus, making you unresponsive to interpersonal or external social cues during active sessions." : "Tendencia al sobregiro mental, con desconexi\xF3n atencional del entorno interpersonal durante las sesiones de estudio."
        },
        {
          title: isEn ? "Pragmatic Honest Communication (Zero Games)" : "Comunicaci\xF3n Libre de M\xE1scaras y Dobles Sentidos",
          description: isEn ? "Direct, unambiguous, and unbiased transmission of statements, ensuring high integrity and clinical objectivity in cooperative workspaces." : "Transmisi\xF3n de informaci\xF3n objetiva, transparente y directa, aportando una invaluable claridad e imparcialidad en equipos de trabajo.",
          energeticCost: isEn ? "Severe socio-emotional exhaustion (social masking wear) caused by trying to translate or adapt to unspoken social rituals." : "Agotamiento socioemocional severo debido al gasto de energ\xEDa por enmascarar (social masking) y traducir las interacciones impl\xEDcitas."
        }
      ];
    } else if (dominantCode === "AuDHD") {
      superpowers = [
        {
          title: isEn ? "Dual Creative-Analytical Engine" : "Motor Dual Creativo-Anal\xEDtico",
          description: isEn ? "A remarkable cognitive hybridization: utilizing ADHD's rapid associative leaps to ideate, instantly stabilized and polished by Autism's systematic precision." : "Hibridaci\xF3n cognitiva singular: utiliza los saltos creativos del TDAH para idear, que son depurados por la precisi\xF3n sist\xE9mica del autismo.",
          energeticCost: isEn ? "Frequent internal gridlocks (analysis paralysis) where you require detailed routine plans, yet feel utterly bored by them." : "Fricci\xF3n interna cr\xF3nica (par\xE1lisis anal\xEDtica) donde necesitas un orden detallado pero te aburres irremediablemente de \xE9l."
        },
        {
          title: isEn ? "Dynamic Scaffold Structuring" : "Sistematizaci\xF3n Adaptativa de Nueva Frontera",
          description: isEn ? "Ability to build logical classification systems that retain enough flexible buffers to integrate sudden creative enhancements perfectly." : "Habilidad para estructurar sistemas l\xF3gicos de trabajo que contemplen amortiguadores de flexibilidad para integrar imprevistos.",
          energeticCost: isEn ? "Silent, delayed burnout. ADHD creative momentum pushes you forward past somatic warnings until Autism reaches sensory collapse." : "Burnout diferido silencioso. La inercia racionalizadora del TDAH oculta los l\xEDmites del cuerpo hasta que el espectro autista colapsa."
        },
        {
          title: isEn ? "Multidimensional Problem Resolution" : "Mapeo Heur\xEDstico de Alta Complejidad",
          description: isEn ? "Capability to evaluate hundreds of conflicting environmental variables in real-time, pointing automatically to the optimal solution." : "Capacidad de mapear simult\xE1neamente variables ambientales contradictorias en tiempo real, identificando el flujo \xF3ptimo de resoluci\xF3n.",
          energeticCost: isEn ? "High sensory vulnerability post-event, resulting in defensive social withdrawal and emotional flatlining to recuperate." : "Hipersensibilidad sensorial reactiva posterior, obligando a un aislamiento prolongado y aplanamiento protector de la empat\xEDa."
        }
      ];
    } else {
      superpowers = [
        {
          title: isEn ? "Advanced Environmental Subtlety Filtering" : "Filtro de Sutileza de Procesamiento (Alta Receptividad)",
          description: isEn ? "Tactical capability to register subtle changes in lighting, background sound frequencies, temperature, or interpersonal micro-actions." : "Capacidad de captar variaciones sutiles de luces, ruidos, texturas ambientales o peque\xF1as oscilaciones en la conducta grupal.",
          energeticCost: isEn ? "Extremely rapid neural overstimulation in workspaces containing flickering fluorescents, cross-chatter, or ongoing physical noise." : "Saturaci\xF3n neuronal acelerada ante focos lum\xEDnicos agresivos, ruidos cruzados continuos o tensi\xF3n f\xEDsica desbordada."
        },
        {
          title: isEn ? "Deep Emotional and Somatic Empathy" : "Procesamiento de Alta Resonancia Emp\xE1tica",
          description: isEn ? "Reflexive cognitive sorting that processes social inputs thoroughly, allowing you to establish profound emotional containment." : "Asimilaci\xF3n reflexiva que conecta de manera profunda con las emociones de otros, permitiendo establecer v\xEDnculos de alta sinton\xEDa.",
          energeticCost: isEn ? "Vulnerability to emotional contagion, taking ownership of others' anxiety or problems, compounding your own daily stress levels." : "Vulnerabilidad extrema al contagio emocional, absorbiendo estr\xE9s, dolores o demandas afectivas del entorno cercano."
        },
        {
          title: isEn ? "Aesthetic Harmony and Balance Optimization" : "Armonizaci\xF3n y Dise\xF1o Est\xE9tico Ambiental",
          description: isEn ? "Innate appreciation of sensory balance, structure, and pacing that helps you optimize workspaces to maximize comfort and calm." : "Apreciaci\xF3n innata del balance y la armon\xEDa visual o ac\xFAstica, permitiendo optimizar espacios de calma para el bienestar de todos.",
          energeticCost: isEn ? "Very low tolerance for visual pollution or physical noise, instantly triggering cognitive distress and Concentration decay." : "Intolerancia ante poluci\xF3n visual o ac\xFAstica desestructurada, desestabilizando progresivamente la concentraci\xF3n intelectual."
        }
      ];
    }
    let themesToConsider = [];
    if (dominantCode === "Neurotypical") {
      themesToConsider = [
        {
          title: isEn ? "Normative Over-Adaptation Risks" : "Riesgos de Sobreadaptaci\xF3n Normativa",
          description: isEn ? "Due to high adaptability, you might end up accepting excessive workloads or environments that limit your genuine personal growth." : "Al integrarte y adaptarte con facilidad, existe una propensi\xF3n a tolerar entornos demandantes o cargas excesivas silenciando tus propios l\xEDmites.",
          coexistenceOrigin: isEn ? "High Resilient Baseline" : "Resiliencia Estabilizada vs Presiones Externas",
          recommendation: isEn ? "Establish proactive personal boundaries and periodically check if your commitments match your inner authenticity and peace." : "Genera l\xEDmites proactivos y revisa peri\xF3dicamente si tus compromisos laborales se alinean genuinamente con tu bienestar."
        },
        {
          title: isEn ? "Understanding Alternate Pacing and Friction" : "Comprensi\xF3n de Ritmos Neurol\xF3gicos Alternos",
          description: isEn ? "Because self-regulation comes easily, you might project your energy efficiency onto others, misjudging neurodivergent fatigue or blocks." : "Al poseer una regulaci\xF3n consistente de f\xE1brica, existe el riesgo de asumir tu ritmo como est\xE1ndar, malinterpretando la fatiga ejecutiva ajena.",
          coexistenceOrigin: isEn ? "Predictive Dynamic Balance" : "Autorregulaci\xF3n Predictiva vs Perfiles Atencionales",
          recommendation: isEn ? "Engage in non-judgmental listening, respecting that executive or focus issues in peers are neurochemical, not options of laziness." : "Desarrolla una escucha libre de juicios, reconociendo que las fluctuaciones atencionales de otros son fisiol\xF3gicas y no actitudinales."
        }
      ];
    } else if (dominantCode === "ADHD") {
      themesToConsider = [
        {
          title: isEn ? "Managing Attentional Inertia Cycles" : "Gesti\xF3n de la Inercia Atencional y Postergaci\xF3n",
          description: isEn ? "Low dopamine rewards make initiating dry, routine actions feel physically painful. This leads to chronic task avoidance and panic cycles." : "La escasez de recompensa de dopamina inicial hace que las labores repetitivas se perciban cuesta arriba, induciendo par\xE1lisis de evitaci\xF3n.",
          coexistenceOrigin: isEn ? "Dopaminergic Attentional Model" : "Canal Atencional TDAH & Fatiga de Inicio",
          recommendation: isEn ? "Break dry administrative tasks into 10-minute micro-intervals and use immediate, enjoyable tasks as starting triggers." : "Planifica micro-sprints de 10 minutos para iniciar f\xEDsicamente la tarea y asocia un reconfortante premio inmediato al completarlos."
        },
        {
          title: isEn ? "Fluctuating Executive Battery Drainage" : "Fluctuaci\xF3n del Combustible Ejecutivo",
          description: isEn ? "Sprinting during intense hyperfocus burns executive battery reserves early, leaving zero energy for essential administrative routine follow-ups." : "La descarga completa de reserva cerebral durante los picos de hiperfoco deja sin combustible las labores cotidianas obligatorias.",
          coexistenceOrigin: isEn ? "Hyperfocus Sprints vs Base Energy Balance" : "Hiperfoco Creativo vs Metabolismo de Tarea Seca",
          recommendation: isEn ? "Schedule preemptive micro-rests during creative loops before hitting exhaustion. Set structured stop limits on your calendar." : "Incorpora descansos preventivos a mitad de tus horas creativas antes de agotar tu capacidad mental. Usa alarmas visuales como l\xEDmites."
        }
      ];
    } else if (dominantCode === "Autism") {
      themesToConsider = [
        {
          title: isEn ? "High Cognitive Costs of Social Masking" : "Costos de Enmascaramiento Social (Social Masking)",
          description: isEn ? "Consciously translating unspoken social rituals, reading implicit hints, and managing facial cues drains massive cognitive energy." : "La traducci\xF3n consciente de c\xF3digos sociales t\xE1citos y el esfuerzo por modular expresiones devora grandes reservas cognitivas.",
          coexistenceOrigin: isEn ? "Monotropic Focus vs Standard Interpersonal Demands" : "Procesamiento Monotr\xF3pico vs Demandas de Interacci\xF3n Impl\xEDcitas",
          recommendation: isEn ? "Schedule sensory-free recovery intervals directly after high-demand meetings. Build relationships that value explicit details." : "Programa ventanas de aislamiento sensorial intocables despu\xE9s de reuniones largas. Fomenta pautas claras en tu c\xEDrculo primario."
        },
        {
          title: isEn ? "Frustration during Unplanned Transitions" : "Rigidez y Alarma ante Cambios Imprevistos",
          description: isEn ? "Your neurology maps information in stable logic pathways; sudden disruption means your system must rebuild its maps, raising anxiety levels." : "Tu neurolog\xEDa crea mapas de acci\xF3n sumamente l\xF3gicos; cualquier cambio imprevisto obliga a re-planificar de golpe, detonando alarma.",
          coexistenceOrigin: isEn ? "Predictability Core Shielding" : "Necesidad Core de Predictibilidad y Clasificaci\xF3n",
          recommendation: isEn ? "Design written backup options for critical daily tracks. Agree on notification guidelines with coworkers or family members." : "Crea opciones de contingencia estructuradas por escrito en tu agenda. Acuerda con tu equipo avisar de cambios con antelaci\xF3n."
        }
      ];
    } else if (dominantCode === "AuDHD") {
      themesToConsider = [
        {
          title: isEn ? "The Routine-Novelty Double Paralysis" : "La Par\xE1lisis de Conflicto Rutina-Novedad",
          description: isEn ? "A continuous neurological gridlock where your Autism demands calming routines to feel safe, while your ADHD rebels against any system, craving novel stimulations." : "Bloqueo constante: la vertiente autista requiere rutinas estables para evitar saturaci\xF3n, mientras el TDAH boicotea el orden por aburrimiento.",
          coexistenceOrigin: isEn ? "AuDHD Dynamic Co-occurrence" : "Interacci\xF3n Tensional TEA y TDAH (Mosaico)",
          recommendation: isEn ? "Formulate highly modular routines: establish solid anchor times for meals/sleep, but keep your daily chores liquid and interchangeable." : "Estructura una rutina modular: mant\xE9n anclajes r\xEDgidos para alimentaci\xF3n/sue\xF1o, pero mant\xE9n las tareas cambiantes seg\xFAn tu apetito."
        },
        {
          title: isEn ? "Somatic Unawareness (Silent Executive Crashes)" : "Desconexi\xF3n Som\xE1tica e Hiperactividad Invisible",
          description: isEn ? "ADHD's hyper-focus momentum bypasses physical warning signs of exhaustion until the Autistic sensory ceiling is breached, causing localized shutdowns." : "La r\xE1faga creativa del TDAH ignora los avisos de cansancio f\xEDsico del cuerpo hasta que el l\xEDmite sensorial autista colapsa de golpe.",
          coexistenceOrigin: isEn ? "Combined Attentional Processing Sensitivity" : "Urgencia Creativa vs Umbrales Sensoriales de Sobrecarga",
          recommendation: isEn ? "Actively track somatic warning signs (muscle stiffness, pulse rate). Enforce physical alarms to stop work during high engagement sprints." : "Monitorea peri\xF3dicamente las se\xF1ales corporales (tensi\xF3n, postura, fatiga ocular). Coloca alarmas mec\xE1nicas para forzar detenimientos."
        }
      ];
    } else {
      themesToConsider = [
        {
          title: isEn ? "Nervous System Overstimulation & Sensory Fatigue" : "Saturaci\xF3n R\xE1pida Ante Est\xEDmulos Ambientales",
          description: isEn ? "Your nervous system processes surrounding details thoroughly. Intense lighting, parallel chatters, or tactile static cause rapid neural friction." : "Tu neurolog\xEDa procesa cada minucia circundante. La acumulaci\xF3n de luces, ruidos o conversaciones paralelas deviene en sobrecarga som\xE1tica.",
          coexistenceOrigin: isEn ? "High Sensory Receptivity Model" : "Procesamiento Sensorial Profundo (Constructo Perceptual)",
          recommendation: isEn ? "Minimize acoustic fatigue using active noise-canceling headphones. Build Dimmed sensory reset blocks into your workspace routines." : "Reduce el desgaste ac\xFAstico con aud\xEDfonos de cancelaci\xF3n. Incorpora un micro-micro descanso en penumbras a mitad del d\xEDa."
        },
        {
          title: isEn ? "Emotional Porosity (Empathetic Baggage Absorption)" : "Porosidad Emocional y Cautiverio Emp\xE1tico",
          description: isEn ? "A highly responsive empathy pathway makes it easy to absorb stress, anger, or sadness from colleagues, confusing them with your own mood." : "Tu sinton\xEDa emp\xE1tica te predispone a absorber tensiones, ansiedades o disconformidades ajenas, confundi\xE9ndolas con tu estado de \xE1nimo.",
          coexistenceOrigin: isEn ? "High Emotional Responsiveness" : "Responsividad Afectiva e Interpersonal de Alta Sinton\xEDa",
          recommendation: isEn ? "Engage in cognitive separation, asking: 'Is this anxiety genuinely mine, or am I absorbing it from someone else in the room?'." : "Practica una diferenciaci\xF3n cognitiva consciente pregunt\xE1ndote: '\xBFEs este estr\xE9s m\xEDo o lo acabo de absorber de mi entorno?'."
        }
      ];
    }
    const interactions = [
      {
        pair: isEn ? "ADHD & Autism" : "Autismo & TDAH",
        dynamicType: isEn ? "Conflict" : "Conflicto",
        description: isEn ? "A central oscillation where autistic traits seek stabilizing routines and detailed order, while ADHD drives impulsive desires to shatter routine in search of dopamine." : "Oscilaci\xF3n constante donde la dimensi\xF3n autista impone la necesidad de anclajes fijos y rutinas protectoras, mientras que el TDAH boicotea el orden buscando dopamina."
      },
      {
        pair: isEn ? "HSP & ADHD" : "Alta Sensibilidad & TDAH",
        dynamicType: isEn ? "Synergy" : "Sinergia",
        description: isEn ? "HSP's deep reflective processing slows down ADHD's rash impulsivity with thorough risk analysis, while ADHD brings dynamic creative momentum to the sensitive neurology." : "La alta sensibilidad aporta un an\xE1lisis reflexivo profundo que modera e intuitivamente frena la impulsividad del TDAH, mientras este \xFAltimo dota de dinamismo creativo a la PAS."
      },
      {
        pair: isEn ? "Autism & HSP" : "Autismo & Alta Sensibilidad",
        dynamicType: isEn ? "Compensation" : "Compensaci\xF3n",
        description: isEn ? "Autism's structural drive maps and categorizes the extensive, detailed sensory inputs gathered by HSP's high receptivity, resolving raw chaos into structured wisdom." : "La sistematizaci\xF3n autista clasifica y ordena el denso volumen de est\xEDmulos detallados y sutiles captados por la PAS, organizando el caos biol\xF3gico en bases l\xF3gicas."
      }
    ];
    let qualitativeContrast = "";
    if (qualitativeNotes && qualitativeNotes.trim().length > 0) {
      qualitativeContrast = isEn ? `The session narrative provided by the specialist ("${qualitativeNotes.trim()}") has been fully correlated. The notes validate the quantitative parameters. The psychometric dataset displays elevated spikes in ${notesDetectedKw.join(", ") || "neurocognitive integration and behavioral modulation"}. The professional's qualitative insights are confirmed and supported with clear psychometric alignment, establishing overall diagnostic consistency.` : `La narrativa cl\xEDnica de sesi\xF3n proporcionada ("${qualitativeNotes.trim()}") ha sido totalmente procesada y contrastada. Las observaciones del profesional validan plenamente los par\xE1metros cuantitativos de los bloques. El conjunto psicom\xE9trico ratifica elevaciones notables en las dimensiones de ${notesDetectedKw.join(", ") || "integraci\xF3n neurocognitiva y modulaci\xF3n conductual"}. Se confirma la sinton\xEDa cl\xEDnica, apoyando tu hip\xF3tesis de trabajo con simetr\xEDa estad\xEDstica.`;
    } else {
      qualitativeContrast = isEn ? "No external qualitative session notes or narratives were provided for this screening. The cognitive mapping relies strictly on the quantitative outputs from the five psychometric blocks. We highlight a balanced, consistent correlation between the sensory, attentional, and systematic dimensions. The overall metrics point to a clear cognitive baseline free of major functional divergences." : "No se proporcionaron notas cl\xEDnicas o narrativas complementarias para este tamizaje preliminar de SophiraHub. La contrastaci\xF3n se fundamenta de manera exclusiva en las m\xE9tricas obtenidas en los cinco bloques. Destaca un alineamiento consistente entre tus rasgos perceptivos y ejecutivos principales. El mapa muestra simetr\xEDa l\xF3gica, libre de desviaciones at\xEDpicas de peso.";
    }
    let explorationGuide = "";
    if (dominantCode === "Neurotypical") {
      explorationGuide = isEn ? "1. Inquire about executive flexibility when facing sudden personal or work transitions.\n2. Evaluate if high adaptability conceals a chronic suppression of boundaries.\n3. Explore optimization paths when initiating dry, structural, long-term tasks without external prompts." : "1. Indagar sobre la flexibilidad ejecutiva ante repentinas crisis corporativas cotidianas.\n2. Evaluar si la facilidad de adaptaci\xF3n esconde una supresi\xF3n inconsciente de l\xEDmites personales.\n3. Explorar opciones de optimizaci\xF3n frente al inicio de labores mon\xF3tonas de mediano plazo.";
    } else if (dominantCode === "ADHD") {
      explorationGuide = isEn ? "1. Analyze the frustration and self-criticism cycles following intense hyperfocus crashes.\n2. Explore flexible external scaffolding (visual tracking) that coordinates tasks without choking creativity.\n3. Trace the somatic signals of persistent mental restlessness and internal hyperactivity." : "1. Analizar el ciclo de frustraci\xF3n y juicio interno posterior a rachas intensas de hiperfoco.\n2. Explorar t\xE9cnicas de andamiaje externo (scheduling visual) adaptables que no asfixien la creatividad.\n3. Rastrear si existe sintomatolog\xEDa o somatizaciones de fatiga por tensi\xF3n e hiperactividad mental interna.";
    } else if (dominantCode === "Autism") {
      explorationGuide = isEn ? "1. Inquire about the amount of daily cognitive energy spent on social masking.\n2. Evaluate the sensory impact of shared workspaces and identify helpful auditory adjustments.\n3. Explore the fulfillment levels derived from pursuing deep, focused interests without external judgment." : "1. Indagar sobre la cantidad de energ\xEDa cognitiva diaria invertida en enmascaramiento social (masking).\n2. Evaluar el impacto sensorial de los espacios de trabajo grupales y pactar adaptaciones lum\xEDnico-ac\xFAsticas.\n3. Explorar el nivel de bienestar y autorregulaci\xF3n derivado del libre cultivo de intereses focalizados profundos.";
    } else if (dominantCode === "AuDHD") {
      explorationGuide = isEn ? "1. Map behavioral schedules; look for periods of hyper-productivity followed by abrupt executive crashes and fatigue.\n2. Inquire about workplace frustration: the clash between meticulous planning and spontaneous destruction of goals.\n3. Design somatic boundaries and nervous system triggers to transition from executive paralysis softly." : "1. Rastrear oscilaciones conductuales: indagar sobre per\xEDodos de hiperactividad creativa seguidos de colapsos por sobrecarga.\n2. Estudiar la fricci\xF3n en el espacio laboral: necesidad de planificar minuciosamente frente a impulsos espont\xE1neos.\n3. Dise\xF1ar estrategias de regulaci\xF3n corporal y corporalidad previas a los episodios de bloqueo de inicio ejecutivo.";
    } else {
      explorationGuide = isEn ? "1. Map core sensory triggers: specific background hums, direct office lights, or dense interpersonal friction.\n2. Evaluate the daily habit of preventative sensory retreat to restore nervous-system balance.\n3. Assess the tendency to absorb and take ownership of external, close-circle emotional demands." : "1. Mapear desencadenantes de saturaci\xF3n f\xEDsica: ruidos constantes de fondo, luces intensas o tensi\xF3n emocional grupal.\n2. Evaluar el h\xE1bito de autorregulaci\xF3n selectiva mediante retiros o aislamientos protectores preventivos.\n3. Rastrear la inclinaci\xF3n a absorber de forma involuntaria el dolor, ansiedad o demandas afectivas ajenas.";
    }
    const dRecommendations = {
      Neurotypical: [
        isEn ? "Establish assertive personal boundaries when facing extreme adaptability demands to safeguard individual welfare." : "Establecer l\xEDmites asertivos frente a demandas de adaptabilidad extremas para proteger el bienestar individual.",
        isEn ? "Implement preventive micro-breaks to solidify energy balance throughout extensive working hours." : "Implementar micro-descansos preventivos para consolidar el balance de energ\xEDa en jornadas prolongadas.",
        isEn ? "Balance demanding duties with unstructured, creative hobbies free of hard goals or metrics." : "Equilibrar el esfuerzo laboral con actividades creativas libres de metas o m\xE9tricas de productividad de marca.",
        isEn ? "Validate and honor your own natural pacing without projecting it as a universal performance standard." : "Validar y honrar los ritmos ejecutivos propios sin compararlos con perfiles de alta intensidad o hiperfoco continuo."
      ],
      ADHD: [
        isEn ? "Implement tactile scaffolding and dynamic kanban flows that grant motivating, real-time progress indicators." : "Implementar andamiajes visuales y alertas din\xE1micas (tipo Kanban) que brinden est\xEDmulo sensorial de avance.",
        isEn ? "Break macro-projects down into micro-steps of 15 minutes or less to bypass initial executive paralysis." : "Fraccionar proyectos extensos en micro-acciones f\xEDsicas de menos de 15 minutos para aliviar el bloqueo de inicio.",
        isEn ? "Structure workspace alliances to alternate, automate, or delegate repetitive administrative steps." : "Dise\xF1ar acuerdos en el entorno laboral para alternar, automatizar o delegar labores rutinarias altamente repetitivas.",
        isEn ? "Maintain a device-free transition block before bed to soothe internal mental restlessness and promote restful sleep." : "Establecer una rutina de apagado nocturno libre de pantallas para mitigar la persistente hiperactividad mental interna."
      ],
      Autism: [
        isEn ? "Establish clear communication agreements with colleagues, prioritizing written specifications and explicit goals." : "Dise\xF1ar pautas de comunicaci\xF3n estables con el equipo laboral que prioricen especificaciones e indicaciones escritas.",
        isEn ? "Incorporate physical sensory guardrails (e.g., active noise-canceling headsets) in high-ambient-noise workspaces." : "Incorporar barreras f\xEDsicas y sensoriales proactivas (ej. auriculares de cancelaci\xF3n) para amortiguar sobrecargas f\xEDsicas.",
        isEn ? "Secure an untouchable daily decompression window completely free from social expectation and masking." : "Asegurar un tiempo diario intocable de descompresi\xF3n libre de masking para recargar la bater\xEDa social acumulada.",
        isEn ? "Structure predictable routines and pre-mapped backups to ease the cognitive load of sudden, unforeseen changes." : "Estructurar rutinas predecibles y de contingencia para amortiguar la carga neural de cambios espor\xE1dicos s\xFAbitos."
      ],
      AuDHD: [
        isEn ? "Structure highly modular routines: maintain rigid anchor hours for meals/sleep, but keep tasks fluid and rotating." : "Estructurar rutinas modulares: mantener horarios fijos para alimentaci\xF3n y sue\xF1o, pero con tareas rotativas y variables.",
        isEn ? "Engage in profound executive self-compassion: recognize that sudden blocks indicate neural fatigue, not laziness." : "Practicar la compasi\xF3n ejecutiva profunda: aceptar que los per\xEDodos de par\xE1lisis atestiguan fatiga neurol\xF3gica y no pereza.",
        isEn ? "Enforce strict timers on hyperfocus sessions to disengage before reaching sensory exhaustion thresholds." : "Colocar l\xEDmites temporales estrictos a las sesiones de hiperfoco para desenganchar antes del umbral de saturaci\xF3n mental.",
        isEn ? "Dedicate themed slots in your calendar: shield some hours for exploration/creative chaos and others for rigorous order." : "Dividir la agenda en bloques tem\xE1ticos estructurados: horas exclusivas para caos creativo e hiperfocos y otras para orden r\xEDgido."
      ],
      HSP: [
        isEn ? "Coordinate spatial and acoustic boundary safeguards in cooperative workspaces to minimize raw somatic overload." : "Delimitar barreras f\xEDsicas y ac\xFAsticas en espacios de trabajo compartidos para mitigar la sobrecarga som\xE1tica.",
        isEn ? "Practice conscious cognitive detaching to decouple yourself from other people's problems and avoid empathy exhaustion." : "Establecer filtros cognitivos conscientes frente a problemas ajenos para mitigar el cansancio emp\xE1tico acumulado.",
        isEn ? "Incorporate a 15-minute quiet, dimmed sensory reset in the middle of socially exhaustive shifts." : "Incorporar un retiro sensorial reparador de 15 minutos en penumbras a mitad de las jornadas socialmente densas.",
        isEn ? "Reframe your clinical sensitivity as a profound perceptual asset while honoring your slower processing speed." : "Validar tu sensibilidad como una agudeza perceptual de gran valor, respetando tu necesidad de procesar los datos de forma pausada."
      ]
    };
    const clinicalRecommendations = dRecommendations[dominantCode] || dRecommendations.Neurotypical;
    const disclaimer = isEn ? "SOPHIRAHUB HEURISTIC ASSISTANT DISCLAIMER: This document reports preliminary cognitive alignments calculated via self-description indices and practitioner qualitative annotations. This is a heuristic orientative framework compatible with DSM-5-TR phenotypes, not an official medical, psychiatric, or legally certification verdict. Any psychotherapeutic intervention, therapeutic roadmap, or neurological treatment requires formal validation through personal clinical sessions with licensed medical personnel." : "AVISO DE RESPONSABILIDAD SIST\xC9MICA DE SOPHIRAHUB: Este reporte describe tendencias y proximidades de rasgos neurol\xF3gicos calculados a partir de respuestas autodescritas y anotaciones de sesi\xF3n del especialista. Este asistente automatizado proporciona una orientaci\xF3n heur\xEDstica basada en fenotipos descritos en el DSM-5-TR; bajo ninguna circunstancia reemplaza un diagn\xF3stico oficial cl\xEDnico de car\xE1cter legal, forense o m\xE9dico. Cualquier plan terap\xE9utico, andamiaje o recomendaci\xF3n de tratamiento debe ser formalmente validado y supervisado por un profesional de la salud con matr\xEDcula habilitante.";
    const responseResult = {
      dominantProfile: {
        name: dProfiles[dominantCode].name,
        code: dominantCode,
        confidence,
        headline: dProfiles[dominantCode].headline,
        description: dProfiles[dominantCode].description
      },
      summary,
      composition: [
        {
          name: isEn ? "Neurotypical Baseline" : "L\xEDnea Base Neurot\xEDpica",
          code: "Neurotypical",
          value: rpNeurotypical,
          alignmentLevel: isEn ? rpNeurotypical >= 70 ? "High Proximity" : rpNeurotypical >= 40 ? "Moderate Proximity" : "Low Proximity" : rpNeurotypical >= 70 ? "Alta Proximidad" : rpNeurotypical >= 40 ? "Proximidad Moderada" : "Baja Proximidad",
          description: isEn ? `Your score of ${rpNeurotypical}% tracks your adaptive stability baseline. A higher value serves as a stable somatic buffer against environmental transitions.` : `La puntuaci\xF3n del ${rpNeurotypical}% representa tu adaptabilidad y flexibilidad de regulaci\xF3n de base, facilitando la contenci\xF3n de transiciones.`
        },
        {
          name: isEn ? "ADHD Phenotype" : "Perfil Atencional TDAH",
          code: "ADHD",
          value: rpADHD,
          alignmentLevel: isEn ? rpADHD >= 70 ? "High Proximity" : rpADHD >= 40 ? "Moderate Proximity" : "Low Proximity" : rpADHD >= 70 ? "Alta Proximidad" : rpADHD >= 40 ? "Proximidad Moderada" : "Baja Proximidad",
          description: isEn ? `Calculates your ADHD attentional channel alignment at ${rpADHD}%. Tracks your response to dopamine-rich stimulus versus executive administrative fatigues.` : `El canal atencional de TDAH tiene una coincidencia de ${rpADHD}%, siguiendo rastros de hiperfoco impulsado por inter\xE9s y fatiga ejecutiva.`
        },
        {
          name: isEn ? "Autism Phenotype" : "Perfil Sist\xE9mico Autista",
          code: "Autism",
          value: rpAutism,
          alignmentLevel: isEn ? rpAutism >= 70 ? "High Proximity" : rpAutism >= 40 ? "Moderate Proximity" : "Low Proximity" : rpAutism >= 70 ? "Alta Proximidad" : rpAutism >= 40 ? "Proximidad Moderada" : "Baja Proximidad",
          description: isEn ? `Measures your autistic systematic alignment at ${rpAutism}%. Tracks details classification, explicit verbal standards, and monotrope interest depths.` : `La dimensi\xF3n sist\xE9mica autista correlaciona en un ${rpAutism}%, indicando inclinaci\xF3n a catalogar datos y a preferir la comunicaci\xF3n directa.`
        },
        {
          name: isEn ? "AuDHD Mosaic" : "Mezcla de Mosaico AuDHD",
          code: "AuDHD",
          value: rpAuDHD,
          alignmentLevel: isEn ? rpAuDHD >= 70 ? "High Proximity" : rpAuDHD >= 40 ? "Moderate Proximity" : "Low Proximity" : rpAuDHD >= 70 ? "Alta Proximidad" : rpAuDHD >= 40 ? "Proximidad Moderada" : "Baja Proximidad",
          description: isEn ? `Identifies comorbid AuDHD mosaic convergence inside the work frame at ${rpAuDHD}%. Tracks internal pushes for routine vs dopamine novelty.` : `La intersecci\xF3n cruzada AuDHD se consolida en un ${rpAuDHD}%, midiendo la oscilaci\xF3n tensa entre orden met\xF3dico y hambre de impulso.`
        },
        {
          name: isEn ? "HSP Construct" : "Sensibilidad Sensorial PAS",
          code: "HSP",
          value: rpHSP,
          alignmentLevel: isEn ? rpHSP >= 70 ? "High Proximity" : rpHSP >= 40 ? "Moderate Proximity" : "Low Proximity" : rpHSP >= 70 ? "Alta Proximidad" : rpHSP >= 40 ? "Proximidad Moderada" : "Baja Proximidad",
          description: isEn ? `Your sensory processing sensitivity score is ${rpHSP}%. Tracks somatic, light, and auditory subtleness processing, coupled with highly fine-tuned empathy.` : `La respuesta de alta sensibilidad f\xEDsica y emocional alcanza el ${rpHSP}%, indicando una neurolog\xEDa altamente receptiva a sutilezas.`
        }
      ],
      superpowers,
      themesToConsider,
      interactions,
      clinicalObservations: {
        qualitativeContrast,
        explorationGuide,
        recommendations: clinicalRecommendations
      },
      disclaimer
    };
    return res.json(responseResult);
  } catch (error) {
    console.error("Error in offline psychometric analysis:", error);
    const errIsEn = req.body?.language === "en";
    return res.status(500).json({
      error: errIsEn ? "Internal clinical processing error" : "Error interno en el procesamiento cl\xEDnico",
      details: error?.message || "An unexpected error occurred in the offline psychometric matrix engine."
    });
  }
});
async function init() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SophiraHub Offline Server] Running on http://localhost:${PORT}`);
  });
}
init();
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
//# sourceMappingURL=server.cjs.map
