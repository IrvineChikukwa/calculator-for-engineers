# VS Cals

Calculator for Engineers

This is a responsive front-end prototype. Open `index.html` in a browser, or, with Node.js installed, run `node serve.js` from this folder and open http://127.0.0.1:4173.

The calculator supports basic arithmetic, scientific functions, radians and degrees, and keyboard input. The formula library includes example formulas across several disciplines, numeric solvers and a custom formula editor. The unit converter supports common quantities. History, custom formulas and theme preferences are stored in the browser when local storage is available.

The library is a starting selection and has not been independently validated for engineering design. Check assumptions, units and results before using them in real projects.

This prototype is a web front end. It does not yet include an Android APK, accounts or cloud synchronization.

Use the Fraction key to enter a stacked numerator and denominator. Move between slots with the arrow buttons or keyboard arrows. After calculating, use S↔D to switch between fractional and decimal results. Nested fractions are supported.

S↔D also switches supported decimal results to exact rational or radical forms. Examples include √8 = 2√2, 1/√2 = √2/2 and cos(45°) = √2/2. Exact conversion supports rational arithmetic, square roots and common 15° multiples. Other expressions may remain decimal when an exact form is unavailable.

The calculator starts with Civil Engineering selected. Tap the angle key to cycle through DEG, RAD and GRAD. The display shows a scrollable calculation tape for the current session.

With Civil Engineering selected, tap ƒx to open the Civil Toolkit. It contains 15 calculators with input units, SI and US customary presets, result units and assumptions. Changing an input unit converts the entered value. The Manning calculator uses the SI equation internally and takes the conventional SI Manning coefficient.

The tools provide simplified calculations. Verify the model assumptions, units, applicable design standards and results before using them for engineering decisions. They do not perform code-compliance or structural safety checks.

Reference material for the beam and channel equations includes [HSM University, beam deflection by integration](https://www.hsmuniversity.org/ca/course/pet-240-mechanics-of-solids/lesson-10-beam-deflection-by-integration) and [FHWA, Hydraulic Design of Safe Bridges](https://www.fhwa.dot.gov/engineering/hydraulics/pubs/hif24001.pdf).
