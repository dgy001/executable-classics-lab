// One story plan owns the cast, scenery and scenes. Rendering details are
// supplied by the existing player, not by separate per-entity writing jobs.
export const STORY_PLAN_VERSION = "single-director-v1";
export const STORY_PLAN_PROMPT = `把给定原典编成完整的皮影短片，一次交付故事、人物、布景、道具和分幕。
storyTreatment先让没读过原文的人明白谁、在什么处境、为什么发生这件事、事情怎样推进、最后怎样了，再按内容拆幕。书信、诗论或抒情作品讲清真实的写作或论述处境与思路，不把比喻编成古人实际经历的事件。已知事实与改编表达分清，未知的关系、动机、回信与结果不补造。
故事范围采用“远略近详”：以核心事件为中心，必要的远因简述，临近事件的身份关系、动机和前置行动逐渐展开，核心经过最详细；随后交代直接结果，再用少量文字带到有依据的远期命运、历史变化或文学回响。详略由与核心的关联决定，不机械按时间、字数、比例或幕数分配，也不把故事截在高潮或刚刚脱险。让人物眼前的一刻与后来更大的变化相照，形成时间纵深与余味；不要用空泛的“宏大、渺小、宿命”替代具体事实。后世之事或其他作品的回响须与正文时间分开；可以在结尾回望早出的作品，但不能因为叙述放在后面，就说它在历史上发生得更晚或杜撰影响关系。
例如《鸿门宴》：远因简述秦亡之际的入关之争；近因讲清刘邦先入关、项羽兵力占优，曹无伤告密引出攻刘之议，项伯因与张良有旧而夜访，张良告知刘邦，刘邦经项伯说情并赴鸿门谢罪。核心展开宴上项羽说出告密者、范增示玦未应、项庄舞剑与项伯遮护、张良求援、樊哙闯帐进言、刘邦借如厕离席脱身，保持人物行动之间的因果。直接后果接住刘邦回营、张良留谢献礼、项羽受璧、范增碎玉斗与曹无伤被诛；最后可简短提及数年后的楚汉胜负、项羽败亡、刘邦称帝，使这场宴席与后来天下的归属形成反差。不能让人物提前知道后来的结局，也不把全部楚汉战争展开成另一部戏。这个例子只示范范围和详略，其他作品依自身材料组织。
文学回响的例子：讲蓝田玉烟的诗论，结尾可以转向李商隐《锦瑟》的“蓝田日暖玉生烟”与“只是当时已惘然”，让眼前难以把握的诗境与回望中的惘然相照；明确是在引用另一篇作品，不据相似措辞断言谁影响了谁。
前情、经过和后记必须落实到观众实际看到的分幕与听读到的台词中，不能只留在storyTreatment。扩写可补可见行动与反应，不能改原作因果和结局。每幕beats写可见动作action与当场说出的短台词line；让人物接话、试探、催促、迟疑和回应，用话与行动推进局势，别把故事大纲加上“旁白”逐条念出来。旁白只补必要的前情、时间跳跃与远期回望；停顿要有反应或转折，不留无事发生的长空白。对白注明说话者，改编对白不冒充原话。source只能摘输入原文中的连续原句，没有则留空，不把史实补述或改编台词冒充原文。
roles列全剧实际可见的人物和动物；rig选择真实物种或行当，appearance写身份与造型特征，手持物另列props。settings.description只写无人无动物无独立道具的地点环境，复用同一地点。
每幕cast使用roles里的id，x是中心横坐标百分比，size是整个角色画布占舞台宽度百分比，按物种与远近安排，bottom是离舞台底的百分比。对话相向，留出动作空间。纯环境镜头可空场，全剧必须有演员。props只列本幕使用的道具id；ownerRoleId是角色id或stage，attachTo是肢体或stage。船、桌等独立大物件放stage。
只返回schema JSON。不要生成SVG、CSS、关节轨迹或自评报告。`;

const text = { type: "string" };
const object = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const array = (items: unknown, minItems = 0) => ({ type: "array", items, minItems });
export const storyPlanSchema = object({
  title: text, era: text, ending: text, storyTreatment: text,
  roles: array(object({ id: text, name: text, identity: text, appearance: text,
    rig: { type: "string", enum: ["human", "warrior", "elder", "woman", "child", "rabbit", "tiger", "dragon", "animal"] } }), 1),
  settings: array(object({ id: text, name: text, description: text }), 1),
  props: array(object({ id: text, name: text, description: text, ownerRoleId: text,
    attachTo: { type: "string", enum: ["root", "head", "lu", "lf", "ru", "rf", "ll", "rl", "front", "rear", "tail", "stage"] },
    scale: { type: "number", minimum: 1, maximum: 100 } })),
  scenes: array(object({ title: text, settingId: text, source: text,
    cast: array(object({ roleId: text, x: { type: "number", minimum: 5, maximum: 95 }, size: { type: "number", minimum: 1, maximum: 60 },
      facing: { type: "string", enum: ["left", "right"] }, bottom: { type: "number", minimum: -25, maximum: 40 } })),
    props: array(text), beats: array(object({ action: text, line: text }), 1) }), 1),
});

export interface StoryPlan {
  title: string; era: string; ending: string; storyTreatment: string;
  roles: Array<{ id: string; name: string; identity: string; appearance: string; rig: "human" | "warrior" | "elder" | "woman" | "child" | "rabbit" | "tiger" | "dragon" | "animal" }>;
  settings: Array<{ id: string; name: string; description: string }>;
  props: Array<{ id: string; name: string; description: string; ownerRoleId: string; attachTo: "root" | "head" | "lu" | "lf" | "ru" | "rf" | "ll" | "rl" | "front" | "rear" | "tail" | "stage"; scale: number }>;
  scenes: Array<{ title: string; settingId: string; source: string;
    cast: Array<{ roleId: string; x: number; size: number; facing: "left" | "right"; bottom: number }>;
    props: string[]; beats: Array<{ action: string; line: string }> }>;
}

export function assertVisibleShadowCast(plan: { roles: Array<{ id: string; name?: string }>; scenes: Array<{ cast: Array<{ roleId: string }> }> }): void {
  const roles = new Set(plan.roles?.filter(role => role.id && role.id !== "narrator" && !/旁白/.test(role.name || "")).map(role => role.id));
  if (!roles.size || !plan.scenes?.some(scene => scene.cast?.some(actor => roles.has(actor.roleId)))) {
    throw new Error("皮影人物编排未完成：全剧没有可上场的影人，请续接编剧，不能交付空舞台");
  }
}

export function directorFromStoryPlan(plan: StoryPlan, source: string, canonicalText: string) {
  assertVisibleShadowCast(plan);
  if (!plan.storyTreatment?.trim() || !plan.scenes?.length) throw new Error("皮影故事尚未编写完整");
  const ids = (items: Array<{ id: string }>) => {
    if (!Array.isArray(items) || items.some(item => !item.id) || new Set(items.map(item => item.id)).size !== items.length) throw new Error("皮影素材编号缺失或重复");
    return new Set(items.map(item => item.id));
  };
  const roles = ids(plan.roles), settings = ids(plan.settings), props = ids(plan.props);
  if (plan.props.some(prop => prop.ownerRoleId !== "stage" && !roles.has(prop.ownerRoleId))) throw new Error("皮影道具引用了不存在的人物");
  for (const scene of plan.scenes) {
    if (!settings.has(scene.settingId) || scene.cast.some(actor => !roles.has(actor.roleId)) || scene.props.some(id => !props.has(id))) throw new Error("皮影分幕引用不完整");
    if (!scene.beats?.length || scene.beats.some(beat => !beat.action?.trim() || typeof beat.line !== "string")) throw new Error("皮影分幕缺少可见动作");
    if (scene.cast.some(actor => ![actor.x, actor.size, actor.bottom].every(Number.isFinite) || actor.size <= 0)) throw new Error("皮影人物站位无效");
  }
  return {
    title: plan.title, era: plan.era, source, ending: plan.ending, storyTreatment: plan.storyTreatment,
    artDirection: { visualThesis: "传统雕镂彩色皮影", palette: "暖赭金、朱红、青绿", silhouetteContrast: "人物身份与物种清晰可辨", lightingArc: "暖色透光纸幕", signatureWebEffects: [] as string[] },
    roles: plan.roles.map(role => ({ id: role.id, name: role.name, identity: role.identity, rig: role.rig,
      look: role.appearance, silhouette: role.appearance, face: "清晰侧面脸谱", costume: role.appearance, palette: "赭金、朱红、青绿", signaturePose: "完整中立身架" })),
    settings: plan.settings.map(setting => ({ id: setting.id, name: setting.name, prompt: setting.description, background: setting.description,
      midground: "两侧景物疏密错落，中央留出表演空间", foreground: "清晰连续的低密度地面", lighting: "暖赭金透光纸幕", atmosphere: "依剧情地点呈现" })),
    props: plan.props.map(({ description, ...prop }) => ({ ...prop, prompt: description })),
    scenes: plan.scenes.map((scene, index) => {
      const lengths = scene.beats.map(beat => Math.max(1600, beat.line.length * 240 + 800));
      const duration = Math.max(8000, lengths.reduce((a, b) => a + b, 0) + 1600);
      let elapsed = 0;
      const original = scene.source.trim();
      const cited = original.length >= 2 && canonicalText.includes(original);
      return { ...scene, source: cited ? original : "", citationKind: cited ? "canonical" as const : "narrative-bridge" as const,
        act: index === 0 ? "prologue" as const : index === plan.scenes.length - 1 ? "epilogue" as const : "main" as const,
        nav: String(index + 1).padStart(2, "0"), duration, kicker: "", speaker: "narrator", plain: scene.beats.map(beat => beat.action).join("；"),
        effect: "still" as const, lighting: "暖赭金", transition: "curtain" as const,
        cast: scene.cast.map(actor => ({ ...actor, flip: actor.facing === "left" ? -1 : 1 })),
        beats: scene.beats.map((beat, i) => { const at = elapsed / duration; elapsed += lengths[i]; return { ...beat, at, name: `节拍${i + 1}` }; }),
      };
    }),
    presenceAudit: { scenes: plan.scenes.map((_scene, sceneIndex) => ({ sceneIndex, continuousTimeAndPlace: true, missingRoleIds: [] as string[], extraRoleIds: [] as string[], evidence: "程序核对了素材引用；未调用模型自评，在场合理性仍需观看验收。" })) },
  };
}

export async function loadStoryDirector(
  canonicalText: string, source: string,
  storage: { read: () => Promise<StoryPlan>; write: (plan: StoryPlan) => Promise<void> },
  generate: () => Promise<StoryPlan>,
) {
  try { return directorFromStoryPlan(await storage.read(), source, canonicalText); }
  catch { /* Missing or incomplete plans are never accepted as completed work. */ }
  const plan = await generate();
  const director = directorFromStoryPlan(plan, source, canonicalText);
  await storage.write(plan);
  return director;
}
