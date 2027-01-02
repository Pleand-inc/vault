# A key that presses a button of a part does not reach the page

- waiting 2027-01-02: A search of the scenarios of the unit a-part-that-closes-takes-the-second-press-and-gives-the-keyboard-back, by a reading of extension/content/inline.ts: the first `keydown` of the return key or of the space key on a row of the menu is not stopped, so a listener that a site put on its document hears it, and a site that sends its form at that key would send it. The unit keeps the repeats of the key alone. Not tried in a browser.
