import { expect, it } from 'vitest'
import { parseVoltage } from '../../src/daq/voltage'

it('accepts signed voltages, comments and scientific notation', ()=>{
  expect(parseVoltage('# test\r\n0 -0.003\r\n1e-6\t1.8')).toEqual([[0,-0.003],[1e-6,1.8]])
})
it.each(['0 0','0 0\n0 1','0 0\n1 Infinity','0 0\n1 2 3','0 0\n1 <script>'])('rejects invalid trace %s', text=>{
  expect(()=>parseVoltage(text)).toThrow()
})

it('читает двухколоночный CSV',()=>{
  expect(parseVoltage('time_s,voltage_v\n0,1.2\n0.1,-0.5')).toEqual([[0,1.2],[0.1,-0.5]])
  expect(parseVoltage('t;U\n0;1\n1;2')).toEqual([[0,1],[1,2]])
  expect(()=>parseVoltage('0,1,2\n1,2,3')).toThrow()
})
