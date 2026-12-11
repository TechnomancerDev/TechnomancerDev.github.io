---
title: Cartoon Facial Expression Generator
medium: Unity Tool
tools: Unity, C#, Shader Graph, URP
---
A Unity tool that draws a cartoon face into a texture from Bézier curves, and a shader that shows it as a glowing LED screen. Changing any value redraws the face at once, in the editor or while the game runs, so expressions can be shaped by hand and animated.

Shown here is the sample scene that comes with the tool, rendered in Unity.

## How it works

Each eye is a closed shape of four Bézier curves with their own control points, and an Eye Open value squeezes both eyes shut. The eyebrows are curves of adjustable thickness, and the mouth is a loop of nine points.

![The same face after the script's Set Angry Expression command, which halves Eye Open](02.png)

The script draws the outlines, fills them one row of pixels at a time, and writes the result into a 512 × 512 texture on the face's material.

![The texture the script draws for the sample scene](03.png)

The Shader Graph shader breaks that texture into a grid of cells, softens it with an eight-sample blur, and lights only a dot in the middle of each cell, so the face reads as lights on a screen.
