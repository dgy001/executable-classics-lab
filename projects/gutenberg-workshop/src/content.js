const L = (zh,en) => lang === 'en' ? en : zh;
const SOURCES = [
 {id:'ransom',name:'Harry Ransom Center · The Gutenberg Bible',url:'https://www.hrc.utexas.edu/gutenberg-bible/',note:['谷登堡与富斯特、1450年代的印刷事业；印刷与手抄长期共存。','Gutenberg and Fust’s enterprise; printing and handwriting coexisted.']},
 {id:'jikji',name:'UNESCO · Jikji (1377)',url:'https://www.unesco.org/en/memory-world/baegun-hwasang-chorok-buljo-jikji-simche-yojeol-vol-ii',note:['朝鲜金属活字本《直指》早于谷登堡。','The Korean metal-type Jikji predates Gutenberg.']},
 {id:'indulgence',name:'Gutenberg Bible · Early dated printing & references',url:'https://en.wikipedia.org/wiki/Gutenberg_Bible#Printing_history',note:['1454年的赎罪券印刷；具体工坊归属仍需区别版本。','Dated indulgences from 1454; attributions vary by edition.']},
 {id:'caxton',name:'William Caxton · The “egges” anecdote & references',url:'https://en.wikipedia.org/wiki/William_Caxton#Caxton_and_the_English_language',note:['1490年《埃涅阿斯纪》序言中的 egges / eyren 故事。','Caxton’s 1490 Eneydos prologue and its egges / eyren story.']},
 {id:'vesalius',name:'U.S. National Library of Medicine · Andreas Vesalius',url:'https://www.nlm.nih.gov/exhibition/historicalanatomies/vesalius_home.html',note:['1543年《人体构造》及木刻解剖图。','The 1543 Fabrica and its woodcut anatomical illustrations.']},
 {id:'fabrica',name:'De humani corporis fabrica · Books, corrections & references',url:'https://en.wikipedia.org/wiki/De_humani_corporis_fabrica',note:['以人体观察重新检查盖伦；1543年与1555年版本。','Re-examining Galen through human anatomy; the 1543 and 1555 editions.']},
 {id:'copyright',name:'Yale Law School · Statute of Anne (1710), full text',url:'https://avalon.law.yale.edu/18th_century/anne_1710.asp',note:['《安妮法令》：复制能力与后来限制复制的法律。','The Statute of Anne: copying and the later legal regulation of copies.']},
 {id:'journals',name:'The Royal Society · History of scientific publishing',url:'https://royalsociety.org/journals/publishing-activities/publishing350/',note:['1665年《哲学汇刊》与科学优先权、存档的历史。','Philosophical Transactions (1665), scientific priority and archiving.']},
 {id:'press',name:'Printing press · History & scholarly references',url:'https://en.wikipedia.org/wiki/Printing_press',note:['欧洲印刷系统的技术、经济背景与传播；不是单一发明决定一切。','The technical and economic system of European printing, rather than a single cause of all change.']}
];
const CHAPTERS = [
 {year:'1454',place:['美因茨','MAINZ'],title:['先印给谁？','Who pays for a press?'],short:['一张留白的凭据','A form with empty spaces'],role:['订单与权力','Orders & power'],artifact:['美因茨印制的赎罪券','A Mainz printed indulgence'],date:['1454—1455 · 印刷底稿＋手写填写','1454–1455 · Printed text + handwritten entries'],
 intro:['你刚开了一家印刷工坊。第一笔订单不是让每个人读一本书，而是替教会印一批凭据。两位领取人要用同一块版：哪些内容该印死，哪些必须留白？','You run a new print shop. An early customer is the Church, ordering certificates—not a library for everyone. Two recipients need the same printed form. What should be fixed, and what must stay blank?'],
 question:['复制技术为什么也能加强旧权力？','Why can a copying technology strengthen an existing authority?'],
 facts:[
 ['1454—1455年，美因茨已有印刷赎罪券。固定正文印好，领取人姓名、日期等信息再手写填写。','Printed indulgences appeared in Mainz in 1454–1455. A fixed printed text could be completed by hand with a recipient’s name and date.'],
 ['这些早期凭据与为塞浦路斯筹款有关，不能与六十多年后引发路德争论的赎罪券活动混为一谈。不同早期版本的具体印刷者归属也有争议。','These early certificates concerned fundraising for Cyprus. They should not be confused with the indulgence campaign challenged by Luther over sixty years later. Attribution of particular early editions is debated.']
 ],
 insights:[
 ['空白，是一种技术。','A blank is a technology.','真正被复制的不是每个人的答案，而是所有人必须回答的同一组问题。固定正文＋可变空格，使批量生产与个人信息同时成立。','The repeated object is not everyone’s answer, but the same questions everyone must answer. A fixed template plus variable entries combines scale with individuality.'],
 ['新机器先接旧机构的单。','A new machine takes orders from old institutions.','教会既有钱，也有大量文本需求。印刷早期可以让既有宗教机构办事更方便；它并不天然站在反对权威的一边。','The Church had money and a large demand for texts. Early printing could help established religious institutions operate. A press is not naturally anti-authority.'],
 ['同一种生意，后来可以换客户。','The same business can change customers.','宗教改革时期，印刷商也销售批评教会的小册子。变化来自作者、读者市场、地方保护和冲突的组合，不是机器突然有了新信仰。','During the Reformation, printers also sold criticism of Church authority. Authors, readers, local protection and conflict changed what was printed; the machine did not acquire a new belief.']
 ],
 limit:['印刷没有发明表格，也没有单独造成宗教改革。这里揭示的是一种可重复使用的组织办法。','Printing did not invent forms or single-handedly cause the Reformation. This experiment reveals a repeatable way to organise information.'],sources:['indulgence','ransom','press']},
 {year:'1490',place:['威斯敏斯特','WESTMINSTER'],title:['鸡蛋，怎么拼？','Whose English gets printed?'],short:['一本书里的两种英语','Two Englishes in one book'],role:['市场与语言','Markets & language'],artifact:['卡克斯顿《埃涅阿斯纪》序言','Caxton’s prologue to Eneydos'],date:['1490 · 一本书的语言选择','1490 · A printer’s language problem'],
 intro:['你要用一套版卖给不同地方的人。卡克斯顿讲过一个故事：旅客要 egges，女主人却以为他在说法语；换成 eyren，她才明白。两边说的其实都是英语。先听听你的两位读者。','You want one edition to serve different readers. Caxton tells of a traveller asking for egges. A woman thinks he is speaking French; she understands only when someone says eyren. Both are speaking English. Listen to your two readers.'],
 question:['谁的说法会变成别人眼中的“标准”？','Whose usage gets to look like the standard?'],
 facts:[
 ['卡克斯顿在1490年的序言中，真的用 egges 与 eyren 的故事讨论写作时应选什么词。','In his 1490 prologue, Caxton really used the egges / eyren anecdote to ask which words a writer should choose.'],
 ['印刷商得在同一版本里作出具体语言选择。反复流通的书面形式会变得更熟悉，但标准化还受到行政、教育、词典和读者的影响。','A printer must choose particular forms for an edition. Repeated circulation can make those written forms more familiar, but administration, education, dictionaries and readers also shape standardisation.']
 ],
 insights:[
 ['“标准”也有库存问题。','A standard also has an inventory problem.','同一版面面对更多读者，比为每种说法另排一版更方便。语言选择因而不仅是语法题，也涉及排版投入、销售对象和能否卖完。','One setting of type can serve more readers more conveniently than a separate edition for every usage. Language choice therefore concerns investment, customers and unsold stock as well as grammar.'],
 ['熟悉，不等于天生正确。','Familiar is not inherently correct.','某种形式被更多出版物选中，会显得更“像书面语”。这不证明没被选中的方言错误，只说明它较少占据印刷版面。','A form chosen by more publications can come to look more “bookish.” That does not make excluded dialects wrong; they have less space on the printed page.'],
 ['整齐的书面语，不会消灭口音。','A uniform page does not erase an accent.','共同书面形式后来能被学校、词典和行政反复采用，但人们仍会说不同方言。书写规范与真实口语不是同一件事。','Shared written forms can later be reinforced by schools, dictionaries and administration while people keep speaking different dialects. Written conventions and speech are not the same thing.']
 ],
 limit:['卡克斯顿没有一个人定下现代英语。游戏读者是情境模拟，不是1490年的市场调查。现实中后来通行的是 eggs。','Caxton did not single-handedly standardise modern English. The readers here are a scenario, not a 1490 market survey. Eggs later became the usual form.'],sources:['caxton','press']},
 {year:'1543',place:['巴塞尔','BASEL'],title:['谁能说权威错了？','Who can correct an authority?'],short:['一块下颌骨的证词','A jawbone gives evidence'],role:['图像与证据','Images & evidence'],artifact:['维萨里《人体构造》','Vesalius’s De humani corporis fabrica'],date:['1543 · 活字正文＋木刻图像','1543 · Metal-type text + woodcut images'],
 intro:['旧权威盖伦认为人的下颌骨由两块骨组成。维萨里用人体解剖重新检查这些说法。你桌上是一块成人下颌骨：先观察，再把能让远方读者复查的证据印出去。','Galen described the human lower jaw as two bones. Vesalius re-examined inherited claims through human dissection. Your specimen is an adult human mandible. Inspect it, then print evidence a distant reader can check.'],
 question:['印刷怎样改变“凭什么相信你”？','How can printing change the grounds for believing a claim?'],
 facts:[
 ['1543年，维萨里的《人体构造》在巴塞尔由奥波里努斯印行。人体观察、文字与精细木刻图结合在一起。','In 1543, Johannes Oporinus printed Vesalius’s Fabrica in Basel. Human observation, text and detailed woodcut illustration were brought together.'],
 ['成人下颌骨是一块骨。维萨里指出了盖伦解剖学中的若干错误；但他仍继承了不少旧观点，也不是现代医学的全部起点。','The adult mandible is a single bone. Vesalius corrected several errors in Galenic anatomy, yet retained inherited ideas too. He was not the sole starting point of modern medicine.']
 ],
 insights:[
 ['远方的人终于能指向同一个“A”。','Distant readers can point to the same “A.”','同一版图像与标号提供了共同参照物。不同地方的人能围绕相同部位提出问题，而不必只靠“我见过，所以你信我”。','Repeated figures and labels provide shared reference points. Readers in different places can dispute the same structure rather than rely only on “I saw it, so trust me.”'],
 ['证据也有制作团队。','Evidence has a production team.','解剖者、画师、刻工、排字工与印刷工共同决定读者看见什么。图像不是印刷机拍出的照片；它经过观察、选择、绘制与雕刻。','Anatomists, artists, block cutters, compositors and printers help determine what the reader sees. The picture is not a photograph made by a press; it is observed, selected, drawn and cut.'],
 ['一本旧书可以成为新版的对照组。','An old edition can become a comparison object.','保留下来的版本让后来读者看见哪些论述、图像被修改。印刷可帮助知识累积，也留下被修订的痕迹；只有同一版的页码才可靠对应。','Surviving editions let later readers see which statements and figures changed. Print can support cumulative revision while preserving its traces. Page references reliably match only within the same edition.']
 ],
 limit:['图像的一致不等于结论正确。复查仍需要人体观察、合适样本和判断。成年人的骨骼也不能直接套用到婴儿。','Identical images do not guarantee a correct claim. Checking still requires observation, suitable specimens and judgement. Adult anatomy cannot simply be applied to infants.'],sources:['vesalius','fabrica']}
];
const BONUS = [
 ['“我先发现的”，怎样让陌生人相信？','How do strangers judge “I discovered it first”?','1665年创刊的《哲学汇刊》，把科学报告放进有日期、卷期与作者的连续出版记录里。发表不只是传播内容，也能留下提出主张的时间证据。先后之争从“听谁说过”多了一条可回查的线索；但公开日期不等于自动证明谁最早想到，署名与认可仍可能发生争议。','Philosophical Transactions, founded in 1665, placed scientific reports in a continuing record with dates, issues and authors. Publication could leave evidence of when a claim was made, not merely communicate it. Priority disputes gained a public reference, although a publication date does not prove who first had an idea, and credit can still be contested.','journals'],
 ['复制越容易，为什么反而出现“不许复制”？','Why does easier copying lead to “do not copy”?','排版、插图和纸张要先投入；别人却能利用已经成功的作品重印。围绕投资、控制与作者利益，欧洲逐渐形成印刷特许和版权制度。英国1710年的《安妮法令》是后来一个重要节点。复制的技术能力与复制的法律许可，从来不是一回事。','Type setting, illustration and paper require investment; another publisher can reprint a successful work. Conflicts over investment, control and authorship helped shape printing privileges and copyright. Britain’s Statute of Anne (1710) was a later milestone. The ability to copy and the permission to copy are different things.','copyright'],
 ['纸张也会规定，一个人要怎样被认识。','A sheet can prescribe how a person is known.','表格把姓名、日期、资格等信息放到固定位置，方便核验；但没有空格的问题，也更容易被忽略。这是从历史形式出发的现代思考，不是说1454年的一张赎罪券直接发明了今天的行政系统。','A form gives names, dates and qualifications fixed places, making them easier to check. Information without a field can become easier to overlook. This is a modern inference from a historical form—not a claim that one indulgence invented modern administration.','indulgence']
];
function sourceLinks(ids){return ids.map(id=>{const s=SOURCES.find(x=>x.id===id);return `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.name} ↗</a>`}).join('');}
function tx(pair){return pair[lang==='en'?1:0];}
