// Only what the build does not notice: a name that is not imported fails when its code runs, and not before.
import globals from 'globals';

export default [
    { ignores: ['dist/'] },
    {
        files: ['src/**/*.js'],
        languageOptions: { globals: globals.browser },
        rules: { 'no-undef': 'error' },
    },
    {
        // it works without a page
        files: ['src/core/**/*.js', 'src/targets/**/*.js'],
        languageOptions: { globals: Object.fromEntries(Object.keys(globals.browser).map((name) => [name, 'off'])) },
    },
];
