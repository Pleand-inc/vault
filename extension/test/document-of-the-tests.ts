type NodeOfTheTests = ElementOfTheTests | string;

const partsOfASelector =
  /^(?:#(?<id>[\w-]+)|\.(?<name>[\w-]+)|\[(?<attribute>[\w-]+)(?:=(?<value>[\w-]+))?\]|(?<tag>[a-z][a-z\d]*))$/u;

const partOfAPage =
  /<(?<end>\/)?(?<tag>[a-z][a-z\d]*)(?<attributes>(?:\s+[a-z-]+(?:="[^"]*")?)*)\s*\/?>|(?<text>[^<]+)/gu;

const attributeOfAPart = /(?<name>[a-z-]+)(?:="(?<value>[^"]*)")?/gu;

const tagsWithoutAnEnd = ["meta", "link", "input", "img"];

const nameInADataset = (attribute: string) =>
  attribute
    .slice("data-".length)
    .replace(/-(?<letter>[a-z])/gu, (_, letter: string) =>
      letter.toUpperCase(),
    );

class ElementOfTheTests extends EventTarget {
  readonly tag: string;
  readonly dataset: Record<string, string> = {};
  parent: ElementOfTheTests | null = null;
  private held = "";
  private readonly attributes = new Map<string, string>();
  private nodes = new Array<NodeOfTheTests>();

  constructor(tag: string) {
    super();
    this.tag = tag;
  }

  get value() {
    return this.held;
  }

  set value(value: string) {
    this.held = value;
  }

  get id() {
    return this.getAttribute("id") ?? "";
  }

  get className() {
    return this.getAttribute("class") ?? "";
  }

  set className(names: string) {
    this.setAttribute("class", names);
  }

  get classList() {
    const names = new Set(this.className.split(" ").filter(Boolean));
    const keep = () => {
      this.className = [...names].join(" ");
    };
    return {
      contains: (name: string) => names.has(name),
      add: (name: string) => {
        names.add(name);
        keep();
      },
      remove: (name: string) => {
        names.delete(name);
        keep();
      },
    };
  }

  get hidden() {
    return this.hasAttribute("hidden");
  }

  set hidden(isHidden: boolean) {
    if (isHidden) this.setAttribute("hidden", "");
    else this.removeAttribute("hidden");
  }

  get textOfItsOwn() {
    return this.nodes.filter((node) => typeof node === "string").join("");
  }

  get textContent() {
    return this.nodes
      .map((node) => (typeof node === "string" ? node : node.textContent))
      .join("");
  }

  set textContent(text: string | null) {
    this.replaceChildren(...(text ? [text] : []));
  }

  set innerHTML(_: string) {
    throw new Error("a text was put in as HTML");
  }

  get upwards() {
    const all = new Array<ElementOfTheTests>();
    all.push(this);
    for (let above = this.parent; above !== null; above = above.parent)
      all.push(above);
    return all;
  }

  get isConnected() {
    return this.upwards.includes(documentOfTheTests.root);
  }

  get within() {
    const all = new Array<ElementOfTheTests>();
    const left = [...this.nodes];
    for (let node = left.shift(); node !== undefined; node = left.shift()) {
      if (typeof node === "string") continue;
      all.push(node);
      left.unshift(...node.nodes);
    }
    return all;
  }

  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
    if (name === "value") this.value = value;
    if (name.startsWith("data-")) this.dataset[nameInADataset(name)] = value;
  }

  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }

  hasAttribute(name: string) {
    return this.attributes.has(name);
  }

  removeAttribute(name: string) {
    this.attributes.delete(name);
  }

  append(...added: NodeOfTheTests[]) {
    this.take(added);
    this.nodes.push(...added);
  }

  prepend(...added: NodeOfTheTests[]) {
    this.take(added);
    this.nodes.unshift(...added);
  }

  before(...added: NodeOfTheTests[]) {
    const { parent } = this;
    if (parent === null) return;
    parent.take(added);
    parent.nodes.splice(parent.nodes.indexOf(this), 0, ...added);
  }

  replaceChildren(...added: NodeOfTheTests[]) {
    for (const node of this.nodes)
      if (typeof node !== "string") node.parent = null;
    this.nodes = [];
    this.append(...added);
  }

  remove() {
    if (documentOfTheTests.focused?.upwards.includes(this))
      documentOfTheTests.focused = null;
    if (this.parent !== null)
      this.parent.nodes = this.parent.nodes.filter((node) => node !== this);
    this.parent = null;
  }

  querySelectorAll(selector: string) {
    return this.within.filter((element) => element.isNamedBy(selector));
  }

  querySelector(selector: string) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  closest(selector: string) {
    return this.upwards.find((element) => element.isNamedBy(selector)) ?? null;
  }

  hasChildNodes() {
    return this.nodes.length > 0;
  }

  checkVisibility() {
    return isShown(this);
  }

  focus() {
    documentOfTheTests.focused = this;
  }

  click() {
    this.dispatchEvent(new Event("click"));
  }

  private isNamedBy(selector: string) {
    const parts = partsOfASelector.exec(selector)?.groups;
    if (parts === undefined)
      throw new Error(`the document of the tests reads no ${selector}`);
    const { id, name, attribute, value, tag } = parts;
    if (id !== undefined) return this.id === id;
    if (name !== undefined) return this.className.split(" ").includes(name);
    if (attribute !== undefined)
      return value === undefined
        ? this.hasAttribute(attribute)
        : this.getAttribute(attribute) === value;
    return this.tag === tag;
  }

  private take(added: NodeOfTheTests[]) {
    for (const node of added) {
      if (typeof node === "string") continue;
      node.remove();
      node.parent = this;
    }
  }
}

class InputOfTheTests extends ElementOfTheTests {
  checked = false;

  override setAttribute(name: string, value: string) {
    super.setAttribute(name, value);
    if (name === "checked") this.checked = true;
  }

  select() {
    this.focus();
  }

  override click() {
    if (this.getAttribute("type") !== "radio") {
      super.click();
      return;
    }
    const isTaken = this.dispatchEvent(
      new Event("click", { cancelable: true }),
    );
    if (!isTaken || this.checked) return;
    for (const each of documentOfTheTests.querySelectorAll("input"))
      if (
        each instanceof InputOfTheTests &&
        each.getAttribute("name") === this.getAttribute("name")
      )
        each.checked = false;
    this.checked = true;
    this.dispatchEvent(new Event("change"));
  }
}

class TextAreaOfTheTests extends ElementOfTheTests {}

class FormOfTheTests extends ElementOfTheTests {}

class SelectOfTheTests extends ElementOfTheTests {
  private picked: ElementOfTheTests | null = null;

  override get value() {
    return this.optionAtWhichItStands?.value ?? "";
  }

  override set value(value: string) {
    this.picked =
      this.options.find((option) => option.value === value) ??
      new ElementOfTheTests("option");
  }

  get options() {
    return this.querySelectorAll("option");
  }

  get optionAtWhichItStands() {
    return this.picked ?? this.options[0];
  }

  override replaceChildren(...added: NodeOfTheTests[]) {
    this.picked = null;
    super.replaceChildren(...added);
  }

  pick(text: string) {
    const option = this.options.find((each) => each.textContent === text);
    if (option === undefined) throw new Error(`the list holds no ${text}`);
    if (option === this.optionAtWhichItStands) return;
    this.picked = option;
    this.dispatchEvent(new Event("change"));
  }
}

class DialogOfTheTests extends ElementOfTheTests {
  open = false;
  returnValue = "";

  showModal() {
    this.open = true;
  }

  close(value = this.returnValue) {
    if (!this.open) return;
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent(new Event("close"));
  }
}

class ButtonOfTheTests extends ElementOfTheTests {
  override click() {
    super.click();
    if (this.getAttribute("type") === "button") return;
    const dialog = this.closest("dialog");
    if (dialog instanceof DialogOfTheTests) dialog.close(this.value);
    else
      this.closest("form")?.dispatchEvent(
        new Event("submit", { cancelable: true }),
      );
  }
}

function createElement(tag: string) {
  if (tag === "input") return new InputOfTheTests(tag);
  if (tag === "select") return new SelectOfTheTests(tag);
  if (tag === "textarea") return new TextAreaOfTheTests(tag);
  if (tag === "form") return new FormOfTheTests(tag);
  if (tag === "dialog") return new DialogOfTheTests(tag);
  if (tag === "button") return new ButtonOfTheTests(tag);
  return new ElementOfTheTests(tag);
}

class DocumentOfTheTests {
  root = new ElementOfTheTests("html");
  focused: ElementOfTheTests | null = null;

  get body() {
    return this.root.querySelector("body");
  }

  get activeElement() {
    return this.focused?.isConnected ? this.focused : this.body;
  }

  readonly createElement = createElement;

  querySelector(selector: string) {
    return this.root.querySelector(selector);
  }

  querySelectorAll(selector: string) {
    return this.root.querySelectorAll(selector);
  }

  getElementById(id: string) {
    return this.root.within.find((element) => element.id === id) ?? null;
  }
}

const documentOfTheTests = new DocumentOfTheTests();

export function openAPage(html: string) {
  const root = createElement("html");
  const open = [root];
  for (const { groups } of html
    .replace(/^<!doctype html>\s*<html[^>]*>/u, "")
    .replace("</html>", "")
    .matchAll(partOfAPage)) {
    const { end, tag, attributes = "", text = "" } = groups ?? {};
    if (text.trim() !== "") open.at(-1)?.append(text.trim());
    if (end !== undefined) open.pop();
    else if (tag !== undefined) {
      const element = createElement(tag);
      for (const { groups: attribute } of attributes.matchAll(attributeOfAPart))
        element.setAttribute(attribute?.name ?? "", attribute?.value ?? "");
      open.at(-1)?.append(element);
      if (!tagsWithoutAnEnd.includes(tag)) open.push(element);
    }
  }
  documentOfTheTests.root = root;
  documentOfTheTests.focused = null;
}

Object.assign(globalThis, {
  document: documentOfTheTests,
  HTMLElement: ElementOfTheTests,
  HTMLInputElement: InputOfTheTests,
  HTMLSelectElement: SelectOfTheTests,
  HTMLTextAreaElement: TextAreaOfTheTests,
  HTMLFormElement: FormOfTheTests,
  HTMLButtonElement: ButtonOfTheTests,
  HTMLDialogElement: DialogOfTheTests,
});

export function buttonOf(text: string) {
  const button = [...document.querySelectorAll("button")].find(
    (each) => each.textContent === text,
  );
  if (button === undefined) throw new Error(`the page shows no ${text}`);
  return button;
}

export const buttonsShown = () =>
  [...document.querySelectorAll("button")]
    .filter((button) => button.closest("dialog") === null)
    .map((button) => button.textContent);

export const textsIn = (selector: string) =>
  documentOfTheTests
    .querySelectorAll(selector)
    .flatMap((element) => element.within)
    .map((element) => element.textOfItsOwn)
    .filter((text) => text !== "");

const isShown = (element: ElementOfTheTests) =>
  !element.upwards.some(({ hidden }) => hidden);

export const shownWithin = (element: object) =>
  element instanceof ElementOfTheTests ? element.within.filter(isShown) : [];

const tagsOfTheControls = ["input", "select", "textarea", "button"];

function nameOfTheControl(control: ElementOfTheTests) {
  if (control.tag === "button") return control.textContent ?? "";
  const label =
    documentOfTheTests
      .querySelectorAll("label")
      .find((each) => each.getAttribute("for") === control.id) ??
    control.closest("label");
  return label?.textContent ?? "";
}

export const controlsShownIn = (selector: string) =>
  documentOfTheTests
    .querySelectorAll(selector)
    .flatMap((element) => shownWithin(element))
    .filter(({ tag }) => tagsOfTheControls.includes(tag))
    .map((control) => ({ name: nameOfTheControl(control), control }));

export function listOfThePage(selector: string) {
  const list = documentOfTheTests.querySelector(selector);
  if (!(list instanceof SelectOfTheTests))
    throw new Error(`the page has no list ${selector}`);
  return list;
}

const asALineOfAPage = (text: string) => text.replaceAll(/\s+/gu, " ").trim();

export const textsShownWithin = (element: object) =>
  shownWithin(element)
    .map((each) => asALineOfAPage(each.textOfItsOwn))
    .filter((text) => text !== "");

export function field(name: string) {
  const input = document.getElementById(`field-${name}`);
  if (!(input instanceof HTMLInputElement))
    throw new Error(`the page shows no field ${name}`);
  return input;
}

export const messageAt = (name: string) =>
  document.getElementById(`field-${name}-message`)?.textContent;
