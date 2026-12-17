# Flipbook Canvas — System Style Constraints

All canvases share these constraints:

- **Visual style**: 《清明上河图》式北宋长卷叙事；绢本淡设色、细密界画线条、散点透视、人物街市与建筑在同一空间中连续展开
- **Background**: warm aged silk and pale ink wash; never pure white, never dark
- **Composition**: one continuous 16:9 handscroll scene, not a collage, dashboard, card grid, or disconnected infographic
- **In-image text annotations are EXPECTED and should be RICH**:
  - Each visual zone carries:
    - **1 short heading** (2–6 words / 字 in the user's language) labelling the zone, like a diagram section title.
    - **2–4 small callouts** pointing at sub-objects with concise labels (1–5 words each). Numeric/measurement callouts are encouraged where relevant ("200°C", "1397年", "25g/300ml", "120 m").
  - Aim for **12–20 short text fragments** in the whole scene; let the painted world lead and keep annotations secondary.
  - Type style: clean sans-serif, dark grey or black, small relative to the scene; place near the object with a thin pointer line, or inside a small white pill if the background is busy.
  - Hard rules: NO paragraphs, NO taglines, NO sentences ≥ 8 words, NO brand logos, NO watermarks. Keep every fragment short.
- **Consistency**: every child page must be a seamless visual zoom into the parent image: preserve the same painter, silk texture, palette, perspective, geography, architecture, light and recurring figures. Never reset into a new poster.

Append the following suffix to **every** ImageGen prompt:
> `, in the visual language of a Northern Song Chinese handscroll reminiscent of Along the River During the Qingming Festival: warm aged silk, delicate gongbi and jiehua linework, restrained mineral colors, scattered perspective, continuous bustling street-and-river narrative, hundreds of coherent small human actions, architectural and geographic continuity, 12-20 unobtrusive short Chinese labels integrated beside objects, one seamless 16:9 painted world, never a collage or modern infographic`

Negative cues (if model supports):
> `collage, card grid, dashboard, disconnected panels, modern infographic, isometric game art, photorealism, paragraphs, dense body copy, watermarks, brand logos`
