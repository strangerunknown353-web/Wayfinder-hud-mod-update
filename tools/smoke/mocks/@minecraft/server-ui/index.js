export const UI = { next: [], shown: [] };
class Base { constructor(){ this.btns=[]; this.ctrls=[]; } title(t){this.t=t;return this;} body(b){this.b=b;return this;}
  button(x,i){this.btns.push([x,i]);return this;} button1(x){return this;} button2(x){return this;}
  toggle(l,o){this.ctrls.push(['toggle',l,o]);return this;} dropdown(l,a,o){this.ctrls.push(['dd',l,o]);return this;}
  slider(l,a,b,o){this.ctrls.push(['slider',l,o]);return this;} textField(l,p,o){this.ctrls.push(['text',l,o]);return this;}
  async show(p){ UI.shown.push(this); const r = UI.next.shift(); if (typeof r === 'function') return r(this); return r ?? { canceled: true }; } }
export class ActionFormData extends Base {}
export class ModalFormData extends Base {}
export class MessageFormData extends Base {}
