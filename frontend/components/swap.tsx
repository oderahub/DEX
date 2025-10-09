'use client'

import { useStacks } from '@/hooks/use-stacks'
import { findTwoHopRoute, getMultiHopQuote, Pool } from '@/lib/amm'
import { useCallback, useEffect, useMemo, useState } from 'react'

export interface SwapProps {
  pools: Pool[]
}

export function Swap({ pools }: SwapProps) {
  const { handleSwap, handleMultiHopSwap } = useStacks()
  const [fromToken, setFromToken] = useState<string>(pools[0]['token-0'])
  const [toToken, setToToken] = useState<string>(pools[0]['token-1'])
  const [fromAmount, setFromAmount] = useState<number>(0)
  const [estimatedToAmount, setEstimatedToAmount] = useState<bigint>(BigInt(0))
  const [bestRoute, setBestRoute] = useState<'single' | 'multi' | null>(null)
  const [routeMid, setRouteMid] = useState<string | null>(null)

  const uniqueTokens = pools.reduce((acc, pool) => {
    const token0 = pool['token-0']
    const token1 = pool['token-1']

    if (!acc.includes(token0)) {
      acc.push(token0)
    }

    if (!acc.includes(token1)) {
      acc.push(token1)
    }

    return acc
  }, [] as string[])

  const toTokensList = useMemo(() => {
    const poolsWithFromToken = pools.filter(
      (pool) => pool['token-0'] === fromToken || pool['token-1'] === fromToken
    )
    const tokensFromPools = poolsWithFromToken.reduce((acc, pool) => {
      const token0 = pool['token-0']
      const token1 = pool['token-1']

      if (!acc.includes(token0) && token0 !== fromToken) {
        acc.push(token0)
      }

      if (!acc.includes(token1) && token1 !== fromToken) {
        acc.push(token1)
      }

      return acc
    }, [] as string[])

    return tokensFromPools
  }, [fromToken, pools])

  const estimateSwapOutput = useCallback(async () => {
    setBestRoute(null)
    setRouteMid(null)
    setEstimatedToAmount(BigInt(0))
    if (fromAmount === 0) return

    // Single-hop pool if exists
    const pool = pools.find(
      (p) =>
        (p['token-0'] === fromToken && p['token-1'] === toToken) ||
        (p['token-0'] === toToken && p['token-1'] === fromToken)
    )

    let singleOut = BigInt(0)
    if (pool) {
      const x = BigInt(pool['balance-0'])
      const y = BigInt(pool['balance-1'])
      const k = x * y
      const feesFloat = pool.fee / 10_000

      if (fromToken === pool['token-0']) {
        const dx = BigInt(fromAmount)
        const xMinusDx = x - dx
        if (xMinusDx <= BigInt(0)) {
          singleOut = BigInt(0)
        } else {
          const yPlusDy = k / xMinusDx
          const dy = yPlusDy - y
          const fee = BigInt(Math.ceil(Number(dy) * feesFloat))
          singleOut = dy - fee
        }
      } else {
        const dy = BigInt(fromAmount)
        const yMinusDy = y - dy
        if (yMinusDy <= BigInt(0)) {
          singleOut = BigInt(0)
        } else {
          const xPlusDx = k / yMinusDy
          const dx = xPlusDx - x
          const fee = BigInt(Math.ceil(Number(dx) * feesFloat))
          singleOut = dx - fee
        }
      }
    }

    // Multi-hop candidate
    const route = findTwoHopRoute(pools, fromToken, toToken)
    let multiOut = 0
    if (route) {
      const q = await getMultiHopQuote(
        fromToken,
        route.mid,
        toToken,
        route.feeAB,
        route.feeBC,
        fromAmount
      )
      multiOut = q
    }

    // Compare and choose
    const singleOutNum = Number(singleOut)
    if (multiOut > singleOutNum) {
      setBestRoute('multi')
      setRouteMid(route?.mid ?? null)
      setEstimatedToAmount(BigInt(multiOut))
    } else if (singleOutNum > 0) {
      setBestRoute('single')
      setEstimatedToAmount(singleOut)
    } else if (multiOut > 0) {
      setBestRoute('multi')
      setRouteMid(route?.mid ?? null)
      setEstimatedToAmount(BigInt(multiOut))
    } else {
      setBestRoute(null)
      setEstimatedToAmount(BigInt(0))
    }
  }, [fromToken, toToken, fromAmount, pools])

  useEffect(() => {
    estimateSwapOutput()
  }, [estimateSwapOutput])

  return (
    <div className="flex flex-col max-w-xl w-full gap-4 p-6 border rounded-md">
      <h1 className="text-xl font-bold">Swap</h1>

      <div className="flex flex-col gap-1">
        <span className="font-bold">From</span>
        <select
          className="border-2 border-gray-500 rounded-lg px-4 py-2 text-black"
          value={fromToken}
          onChange={(e) => setFromToken(e.target.value)}
        >
          {uniqueTokens.map((token) => (
            <option key={token} value={token}>
              {token}
            </option>
          ))}
        </select>
        <input
          type="number"
          className="border-2 border-gray-500 rounded-lg px-4 py-2 text-black"
          placeholder="Amount"
          value={fromAmount}
          onChange={(e) => setFromAmount(parseInt(e.target.value))}
        />
      </div>
      <div className="flex flex-col gap-1">
        <span className="font-bold">To</span>
        <select
          className="border-2 border-gray-500 rounded-lg px-4 py-2 text-black"
          value={toToken}
          onChange={(e) => setToToken(e.target.value)}
        >
          {toTokensList.map((token) => (
            <option key={token} value={token}>
              {token}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2 text-sm text-gray-300">
        <span>Estimated Output: {estimatedToAmount.toString()}</span>
        {bestRoute && (
          <span className="px-2 py-0.5 rounded bg-gray-700">
            {bestRoute === 'single'
              ? 'Route: Single-hop'
              : `Route: Multi-hop via ${routeMid?.split('.')[1] ?? ''}`}
          </span>
        )}
      </div>

      <button
        className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded  disabled:bg-gray-700 disabled:cursor-not-allowed"
        disabled={estimatedToAmount <= BigInt(0)}
        onClick={() => {
          if (bestRoute === 'multi') {
            const route = findTwoHopRoute(pools, fromToken, toToken)
            if (!route) return
            // use 0 slippage for now; UI can add tolerance later
            handleMultiHopSwap(
              fromToken,
              route.mid,
              toToken,
              route.feeAB,
              route.feeBC,
              fromAmount,
              Number(estimatedToAmount)
            )
            return
          }
          // single-hop fallback
          const pool = pools.find(
            (p) =>
              (p['token-0'] === fromToken && p['token-1'] === toToken) ||
              (p['token-0'] === toToken && p['token-1'] === fromToken)
          )
          if (!pool) return
          const zeroForOne = fromToken === pool['token-0']
          handleSwap(pool, fromAmount, zeroForOne)
        }}
      >
        Swap
      </button>
    </div>
  )
}
