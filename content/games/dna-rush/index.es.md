---
medium: Juego educativo para navegador
role: Dirección del juego, diseño y programación principal
team: Eduardo Riqué Rovelo (Diseño del juego y arte de personajes), Sergio Francisco Lazos Díaz (Diseño de sonido), Manuel Hernández Núñez (Consultoría), Ariel Martínez Torres (Arte 2D) y Sergio Adrián Núñez Acevedo (Desarrollo en Unity)
game-note: Se ejecuta en el reproductor de Legends of Learning.
---
DNA Rush convierte la estructura del ADN en un rompecabezas. Los jugadores giran ruedas inspiradas en estructuras celulares para elegir nucleótidos, emparejan cada uno con su par como en el ADN real y construyen la cadena de abajo hacia arriba antes de que los alcance una barrera que desciende.

Uay Balam Studios lo hizo para Legends of Learning, donde estudiantes de 6.º a 8.º grado lo juegan en el navegador como una lección de diez minutos sobre genes y mutaciones.

## Cómo está hecho

El juego corre en Unity 6 sobre WebGL, a través del SDK de Legends of Learning. Cada uno de sus diez niveles es un asset de datos que define la secuencia de ADN por construir, qué ruedas recibe el jugador, qué tan rápido cae la barrera y qué power-ups pueden aparecer. El juego está disponible en español, tiene texto a voz y guarda el progreso del jugador.

Después del lanzamiento, Sergio Adrián Núñez Acevedo mejoró gran parte del juego. Lo migró a Unity 6.3, agregó controles táctiles, más idiomas y una regla de rescate para que el jugador siempre tenga un par que formar, y escribió shaders en HLSL para la hélice del menú, el fondo de franjas, los gérmenes y el líquido que inunda la pantalla al perder. También agregó nuevas animaciones y un estilo de pantalla CRT para Jim the Gene, el guía del juego.
