# Flipbook Canvas — Image Prompt Composer

When calling ImageGen, append the style suffix from `system.md` to the planner's `image_prompt`:

```
<planner.image_prompt>, in the visual language of a Northern Song Chinese handscroll reminiscent of Along the River During the Qingming Festival: warm aged silk, delicate gongbi and jiehua linework, restrained mineral colors, scattered perspective, continuous bustling street-and-river narrative, hundreds of coherent small human actions, architectural and geographic continuity, 12-20 unobtrusive short Chinese labels integrated beside objects, one seamless 16:9 painted world, never a collage or modern infographic
```

Pass `size=1920x1080` and `output_path=flipbook-out/<topic-slug>/images/<hash>.png` to ImageGen.

If ImageGen is unavailable, fall back to writing a placeholder SVG to the same path (replace `.png` with `.svg`) and update `node.image` to the `.svg`. Placeholder SVG template:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
  <rect width="1920" height="1080" fill="#F5EFE6"/>
  <text x="960" y="540" text-anchor="middle" font-family="Georgia,serif" font-size="48" fill="#9C8E7A">{{TITLE}}</text>
  <text x="960" y="600" text-anchor="middle" font-family="Georgia,serif" font-size="24" fill="#B4A793">[image pending]</text>
</svg>
```
