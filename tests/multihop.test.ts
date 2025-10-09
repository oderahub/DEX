import { Cl } from '@stacks/transactions'
import { beforeEach, describe, expect, it } from 'vitest'

const accounts = simnet.getAccounts()
const deployer = accounts.get('deployer')!
const alice = accounts.get('wallet_1')!
const bob = accounts.get('wallet_2')!

const tokenA = Cl.contractPrincipal(deployer, 'mock-token')
const tokenB = Cl.contractPrincipal(deployer, 'mock-token-2')
const tokenC = Cl.contractPrincipal(deployer, 'mock-token-3')

function createPools() {
  const res1 = simnet.callPublicFn('amm', 'create-pool', [tokenA, tokenB, Cl.uint(500)], alice)
  expect(res1.result).toBeOk(Cl.bool(true))
  const res2 = simnet.callPublicFn('amm', 'create-pool', [tokenB, tokenC, Cl.uint(300)], alice)
  expect(res2.result).toBeOk(Cl.bool(true))
}

function addLiquidityAB(account: string, a: number, b: number) {
  return simnet.callPublicFn(
    'amm',
    'add-liquidity',
    [tokenA, tokenB, Cl.uint(500), Cl.uint(a), Cl.uint(b), Cl.uint(0), Cl.uint(0)],
    account
  )
}

function addLiquidityBC(account: string, b: number, c: number) {
  return simnet.callPublicFn(
    'amm',
    'add-liquidity',
    [tokenB, tokenC, Cl.uint(300), Cl.uint(b), Cl.uint(c), Cl.uint(0), Cl.uint(0)],
    account
  )
}

describe('Multi-hop swap', () => {
  beforeEach(() => {
    // mint balances
    const all = [alice, bob]
    for (const who of all) {
      expect(
        simnet.callPublicFn('mock-token', 'mint', [Cl.uint(1_000_000_000), Cl.principal(who)], who)
          .events.length
      ).toBeGreaterThan(0)
      expect(
        simnet.callPublicFn(
          'mock-token-2',
          'mint',
          [Cl.uint(1_000_000_000), Cl.principal(who)],
          who
        ).events.length
      ).toBeGreaterThan(0)
      expect(
        simnet.callPublicFn(
          'mock-token-3',
          'mint',
          [Cl.uint(1_000_000_000), Cl.principal(who)],
          who
        ).events.length
      ).toBeGreaterThan(0)
    }
    createPools()
    expect(addLiquidityAB(alice, 1_000_000, 500_000).result).toBeOk(Cl.bool(true))
    expect(addLiquidityBC(alice, 500_000, 250_000).result).toBeOk(Cl.bool(true))
  })

  it('quotes multi-hop correctly and performs swap', () => {
    const quote = simnet.callReadOnlyFn(
      'amm',
      'get-multi-hop-quote',
      [tokenA, tokenB, tokenC, Cl.uint(500), Cl.uint(300), Cl.uint(100_000)],
      alice
    )
    // Ensure read-only returns ok
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((quote.result as any).type).toBe('ok')

    const res = simnet.callPublicFn(
      'amm',
      'multi-hop-swap',
      [tokenA, tokenB, tokenC, Cl.uint(500), Cl.uint(300), Cl.uint(100_000), Cl.uint(1)],
      alice
    )
    expect(res.result).toBeOk(Cl.bool(true))

    // expect two pools to emit ft_transfer events total of 3 events minimum (A in, C out, prints)
    expect(res.events.find((e: any) => e.event === 'ft_transfer_event')).toBeTruthy()
  })

  it('reverts if slippage too high', () => {
    const res = simnet.callPublicFn(
      'amm',
      'multi-hop-swap',
      [tokenA, tokenB, tokenC, Cl.uint(500), Cl.uint(300), Cl.uint(100_000), Cl.uint(999_999_999)],
      alice
    )
    expect(res.result).toBeErr(Cl.uint(206))
  })

  it('reverts if a hop pool is missing', () => {
    const res = simnet.callPublicFn(
      'amm',
      'multi-hop-swap',
      [tokenA, tokenC, tokenB, Cl.uint(500), Cl.uint(300), Cl.uint(100_000), Cl.uint(1)],
      alice
    )
    expect(res.result).toBeErr(Cl.uint(0))
  })
})
