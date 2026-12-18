import '@einoder/tokens/css';
import '@einoder/ui/css';
import { applyPreset } from '@einoder/tokens';
import { LoanTool } from './examples/loan/loan-tool.js';

applyPreset('site');
const tool = new LoanTool().mount(document.getElementById('app'));
// Measured check of the live page against the Design Law: open the console to read it.
console.table(tool.shell.audit().findings);
