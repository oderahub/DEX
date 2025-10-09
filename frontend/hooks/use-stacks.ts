import { addLiquidity, buildMultiHopSwap, createPool, Pool, removeLiquidity, swap } from '@/lib/amm'
import { connect, disconnect, isConnected, getLocalStorage, request } from '@stacks/connect'
import { useEffect, useState } from 'react'

interface UserAddress {
  address: string
  publicKey?: string
}

interface ConnectedUserData {
  addresses: {
    stx: UserAddress[]
    btc: UserAddress[]
  }
}

export function useStacks() {
  const [userData, setUserData] = useState<ConnectedUserData | null>(null)

  async function connectWallet() {
    try {
      await connect()
      // Get the stored data from local storage after connection
      const localData = getLocalStorage()
      setUserData(localData)
      window.location.reload()
    } catch (error) {
      console.error('Connection failed:', error)
    }
  }

  function disconnectWallet() {
    disconnect()
    setUserData(null)
  }

  async function handleCreatePool(token0: string, token1: string, fee: number) {
    try {
      if (!userData) throw new Error('User not connected')
      const options = await createPool(token0, token1, fee)
      const response = await request('stx_callContract', {
        contract: `${options.contractAddress}.${options.contractName}`,
        functionName: options.functionName,
        functionArgs: options.functionArgs,
        postConditionMode: 'allow'
      })
      window.alert('Sent create pool transaction')
      console.log(response)
    } catch (_err) {
      const err = _err as Error
      console.log(err)
      window.alert(err.message)
      return
    }
  }

  async function handleSwap(pool: Pool, amount: number, zeroForOne: boolean) {
    try {
      if (!userData) throw new Error('User not connected')
      const options = await swap(pool, amount, zeroForOne)
      const response = await request('stx_callContract', {
        contract: `${options.contractAddress}.${options.contractName}`,
        functionName: options.functionName,
        functionArgs: options.functionArgs,
        postConditionMode: 'allow'
      })
      window.alert('Sent swap transaction')
      console.log(response)
    } catch (_err) {
      const err = _err as Error
      console.log(err)
      window.alert(err.message)
      return
    }
  }

  async function handleAddLiquidity(pool: Pool, amount0: number, amount1: number) {
    try {
      if (!userData) throw new Error('User not connected')
      const options = await addLiquidity(pool, amount0, amount1)
      const response = await request('stx_callContract', {
        contract: `${options.contractAddress}.${options.contractName}`,
        functionName: options.functionName,
        functionArgs: options.functionArgs,
        postConditionMode: 'allow'
      })
      window.alert('Sent add liquidity transaction')
      console.log({ response })
    } catch (_err) {
      const err = _err as Error
      console.log(err)
      window.alert(err.message)
      return
    }
  }

  async function handleRemoveLiquidity(pool: Pool, liquidity: number) {
    try {
      if (!userData) throw new Error('User not connected')
      const options = await removeLiquidity(pool, liquidity)
      const response = await request('stx_callContract', {
        contract: `${options.contractAddress}.${options.contractName}`,
        functionName: options.functionName,
        functionArgs: options.functionArgs,
        postConditionMode: 'allow'
      })
      window.alert('Sent remove liquidity transaction')
      console.log(response)
    } catch (_err) {
      const err = _err as Error
      console.log(err)
      window.alert(err.message)
      return
    }
  }

  async function handleMultiHopSwap(
    tokenA: string,
    tokenB: string,
    tokenC: string,
    feeAB: number,
    feeBC: number,
    amountIn: number,
    minAmountOut: number
  ) {
    try {
      if (!userData) throw new Error('User not connected')
      const options = buildMultiHopSwap(
        tokenA,
        tokenB,
        tokenC,
        feeAB,
        feeBC,
        amountIn,
        minAmountOut
      )
      const response = await request('stx_callContract', {
        contract: `${options.contractAddress}.${options.contractName}`,
        functionName: options.functionName,
        functionArgs: options.functionArgs,
        postConditionMode: 'allow'
      })
      window.alert('Sent multi-hop swap transaction')
      console.log(response)
    } catch (_err) {
      const err = _err as Error
      console.log(err)
      window.alert(err.message)
      return
    }
  }

  useEffect(() => {
    // Check if user is already connected
    if (isConnected()) {
      const localData = getLocalStorage()
      setUserData(localData)
    }
  }, [])

  return {
    userData,
    handleCreatePool,
    handleSwap,
    handleAddLiquidity,
    handleRemoveLiquidity,
    handleMultiHopSwap,
    connectWallet,
    disconnectWallet
  }
}
