---
title: Generador de expresiones faciales de caricatura
medium: Herramienta para Unity
---
Una herramienta para Unity que dibuja una cara de caricatura en una textura a partir de curvas de Bézier, y un shader que la muestra como una pantalla LED luminosa. Al cambiar cualquier valor, la cara se vuelve a dibujar al instante, en el editor o mientras corre el juego, así que las expresiones se pueden moldear a mano y animar.

Aquí se muestra la escena de ejemplo que viene con la herramienta, renderizada en Unity.

## Cómo funciona

Cada ojo es una figura cerrada de cuatro curvas de Bézier con sus propios puntos de control, y un valor Eye Open va cerrando ambos ojos. Las cejas son curvas de grosor ajustable, y la boca es un contorno de nueve puntos.

![La misma cara después del comando Set Angry Expression del script, que reduce Eye Open a la mitad](02.png)

El script dibuja los contornos, los rellena una fila de píxeles a la vez y escribe el resultado en una textura de 512 × 512 en el material de la cara.

![La textura que dibuja el script para la escena de ejemplo](03.png)

El shader de Shader Graph divide esa textura en una cuadrícula de celdas, la suaviza con un desenfoque de ocho muestras e ilumina solo un punto en el centro de cada celda, de modo que la cara se lee como luces en una pantalla.
