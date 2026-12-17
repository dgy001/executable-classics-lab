# 实际图像生成记录

生成方式：Codex 内置 `image_gen`（项目资产模式）  
生成日期：2026-07-28  
最终项目内格式：JPEG，长边1672px，质量88；原始PNG同时保留在 `film/assets/`。  
统一原则：不让模型生成准确史实文字；所有日期、地址、片名、人物与数据值均在后期排版。

## IG-01｜入夜街景（采用）

最终文件：`film/assets/aigc-night.jpg`  
网站副本：`public/media/aigc/1935-night-street.jpg`

```text
Use case: historical-scene
Asset type: website hero and AIGC microfilm scene plate
Primary request: an explicitly interpretive reconstruction of a Shanghai cinema street at night in 1935, viewed from slightly behind one anonymous audience member walking toward a glowing theater entrance
Scene/backdrop: humid Shanghai night, dark shopfront silhouettes, restrained period street lamps, a distant cinema facade suggested through light rather than copied as a verified reconstruction
Subject: one anonymous adult seen only from behind, small within the frame, no identifiable face; the true main subject is a broad projector-like cone of warm light cutting through mist
Style/medium: cinematic matte painting combining 1930s black-and-white film photography, hand-tinted lithograph texture, layered paper cutout depth, and refined theatrical set design
Composition/framing: wide 16:9 cinematic frame, dramatic deep perspective, foreground paper grain, calm dark area for large Chinese title overlay, no collage panels
Lighting/mood: deep oxblood black, warm tungsten amber, silver-gray mist; solemn, lyrical, historically conscious rather than nostalgic spectacle
Materials/textures: aged newsprint fibers, scratched film emulsion, subtle dust, dark velvet, rain-darkened stone
Constraints: no text, no readable signage, no logos, no watermark, no modern vehicles or objects, no identifiable historical person, do not claim architectural exactness, avoid crowd spectacle
Avoid: generic cyberpunk neon, glossy 3D render, fantasy architecture, oversaturated red, propaganda poster typography, UI frames, cards, split screen
```

人工处理：转JPEG、统一低饱和色彩；网站和影片持续显示AIGC标识。

## IG-02｜抵达纸上戏院（采用）

最终文件：`film/assets/aigc-arrival.jpg`

```text
Use case: historical-scene
Asset type: AIGC microfilm scene plate and website transitional visual
Primary request: an abstract paper-theatre reconstruction of arriving at a 1935 Shanghai cinema, with an anonymous viewer represented only as a small dark paper silhouette approaching a luminous rectangular entrance
Scene/backdrop: black-box stage with layered architectural planes, suspended ticket-shaped paper fragments, a projector beam creating depth; architecture intentionally schematic rather than claimed as exact
Style/medium: elegant 2D paper archive combined with handcrafted 3D theatrical maquette, monochrome silver gelatin texture with restrained oxblood and warm brass accents
Composition/framing: cinematic wide 16:9, strong central depth, foreground dark velvet, open negative space for subtitles, no collage frames or UI
Lighting/mood: solemn tungsten light, dense shadows, dust visible in the beam, poetic museum-installation atmosphere
Materials/textures: aged newsprint, rough photo paper, velvet, brushed brass, scratched film emulsion
Constraints: no text, no readable signs, no logos, no watermark, no identifiable historical person, no ticket price, no claim of architectural accuracy, no modern objects
Avoid: photoreal exact building reconstruction, glossy CGI, cyberpunk neon, fantasy spectacle, busy crowd, generic museum exhibition
```

人工处理：准确场馆名、地址和“票价：官方数据未见记录”全部后期排版。

## IG-X｜悬浮银幕（弃用）

弃用原因：输出自行生成了与本项目无关的轮船主画面，会被误读为《风云儿女》影片内容。整张画面未进入网站、影片、PPT或程序包。

## IG-03｜歌声光环（采用）

最终文件：`film/assets/aigc-sound.jpg`

```text
Use case: stylized-concept
Asset type: AIGC microfilm scene plate
Primary request: a single projector beam leaves a blank white cinema screen and transforms into layered concentric sound waves crossing a dark miniature paper city; one tiny anonymous audience silhouette stands below, clearly symbolic rather than a documented person
Scene/backdrop: abstract black-box paper theatre inspired by 1930s Shanghai cinema culture, no exact street or architecture claim
Style/medium: museum-grade handcrafted paper sculpture combined with ink wash, scratched monochrome film texture, and subtle volumetric light
Composition/framing: wide 16:9, sound waves sweep diagonally from the screen into deep space, strong negative space for subtitles, no panels or UI
Lighting/mood: luminous warm projector white, silver gray, deep oxblood shadows, restrained urgency and dignity
Materials/textures: translucent paper rings, rough newsprint, black velvet, brass, dust in light
Constraints: blank screen, no text, no lyrics, no national symbols, no logos, no watermark, no identifiable historical person, no invented historical scene, no modern objects
Avoid: audio equalizer graphics, propaganda poster, glossy CGI, neon, fantasy spectacle, crowds, readable signage
```

人工处理：只把光环作为“唱响并传播”的情境象征；不展示传播路线或观众反应数据。

## IG-04｜戏单余响（采用）

最终文件：`film/assets/aigc-echo.jpg`

```text
Use case: stylized-concept
Asset type: AIGC microfilm closing scene plate
Primary request: a black-box theatre after the lights come up, with hundreds of narrow paper playbill strips receding into a deep archive corridor; an empty gap in the foreground is deliberately marked only through absence, symbolizing that none belong to the 1930–1949 target period
Scene/backdrop: abstract archive stage, one distant warm doorway, no exact historical event claim
Style/medium: handcrafted 2D paper ephemera arranged in a 3D theatrical installation, monochrome newsprint, dark velvet and restrained brass
Composition/framing: wide 16:9, symmetrical deep perspective, paper strips float sparsely rather than clutter, clear negative space for subtitles and final source credits
Lighting/mood: lights-after-show quietness, warm exit glow, solemn and reflective
Materials/textures: aged paper edges, letterpress ink texture without readable words, dark velvet, dust
Constraints: no text, no numbers, no readable playbill content, no logos, no watermark, no identifiable person, no implication that the papers date from 1935, no modern objects
Avoid: data dashboard, bar chart, museum display labels, fantasy library, glossy CGI, crowded collage, bright colors
```

人工处理：视觉纸条数量不承担统计含义；准确结论由后期写明“1930—1949：0/897”。
