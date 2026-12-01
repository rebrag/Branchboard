import { describe, expect, it } from 'vitest'

import { checking, context, validWizardData } from '@/test/wizardFixtures'

import {
  createEmptyWizardData,
  DATA_STEPS,
  serverFieldName,
  stepForServerField,
  toOpenAccountRequest,
  validateAll,
  validateStep,
  wizardDataFromRequest,
  type WizardData,
} from './accountWizard'

/** Applies changes to one step of an otherwise valid application. */
function withStep<K extends keyof WizardData>(
  step: K,
  changes: Partial<WizardData[K]>,
): WizardData {
  const data = validWizardData()
  Object.assign(data[step], changes)
  return data
}

describe('validateStep', () => {
  it('accepts every step of a complete application', () => {
    const data = validWizardData()

    for (const step of DATA_STEPS) {
      expect(validateStep(step, data, context), step).toEqual({ valid: true, errors: {} })
    }
  })

  it('rejects every step of a blank application', () => {
    const data = createEmptyWizardData()

    for (const step of DATA_STEPS) {
      expect(validateStep(step, data, context).valid, step).toBe(false)
    }
  })

  describe('product', () => {
    it('requires a product', () => {
      const result = validateStep('product', withStep('product', { productType: null }), context)

      expect(result.valid).toBe(false)
      expect(result.errors.productType).toBe('Select a product to continue.')
    })

    it('requires a term for a CD', () => {
      const result = validateStep(
        'product',
        withStep('product', { productType: 'CD', termMonths: null }),
        context,
      )

      expect(result.errors).toEqual({ termMonths: 'Select a term for the CD.' })
    })

    it.each([6, 12, 24])('accepts a %i-month CD term', (termMonths) => {
      const result = validateStep(
        'product',
        withStep('product', { productType: 'CD', termMonths }),
        context,
      )

      expect(result.valid).toBe(true)
    })

    it.each([0, 9, 18, 36])('rejects an unsupported %i-month CD term', (termMonths) => {
      const result = validateStep(
        'product',
        withStep('product', { productType: 'CD', termMonths }),
        context,
      )

      expect(result.errors.termMonths).toBeDefined()
    })

    it('does not ask for a term on checking or savings', () => {
      const result = validateStep(
        'product',
        withStep('product', { productType: 'Checking', termMonths: null }),
        context,
      )

      expect(result.valid).toBe(true)
    })

    it('treats the nickname as optional but caps its length', () => {
      expect(validateStep('product', withStep('product', { nickname: '' }), context).valid).toBe(
        true,
      )

      const tooLong = validateStep(
        'product',
        withStep('product', { nickname: 'x'.repeat(41) }),
        context,
      )
      expect(tooLong.errors.nickname).toContain('40 characters')
    })
  })

  describe('identity', () => {
    it.each(['governmentIdVerified', 'addressVerified', 'ofacCheckPassed'] as const)(
      'requires %s to be confirmed',
      (field) => {
        const result = validateStep('identity', withStep('identity', { [field]: false }), context)

        expect(result.valid).toBe(false)
        expect(Object.keys(result.errors)).toEqual([field])
      },
    )

    it('requires an ID type', () => {
      const result = validateStep('identity', withStep('identity', { idType: null }), context)

      expect(result.errors.idType).toBe('Select the type of ID presented.')
    })

    it.each(['', '123', '12345', '12 4', '12-4', 'abc!'])(
      'rejects "%s" as the last 4 of the ID number',
      (idLast4) => {
        const result = validateStep('identity', withStep('identity', { idLast4 }), context)

        expect(result.errors.idLast4).toBeDefined()
      },
    )

    it.each(['4821', 'A1B2', 'x9y8', ' 4821 '])('accepts "%s" as the last 4', (idLast4) => {
      const result = validateStep('identity', withStep('identity', { idLast4 }), context)

      expect(result.valid).toBe(true)
    })

    it('reports every unmet check at once', () => {
      const result = validateStep('identity', createEmptyWizardData(), context)

      expect(Object.keys(result.errors).sort()).toEqual([
        'addressVerified',
        'governmentIdVerified',
        'idLast4',
        'idType',
        'ofacCheckPassed',
      ])
    })
  })

  describe('ownership', () => {
    it('requires an explicit choice', () => {
      const result = validateStep('ownership', withStep('ownership', { ownership: null }), context)

      expect(result.errors).toEqual({ ownership: 'Select who will own the account.' })
    })

    it('needs nothing more for an individual account', () => {
      const result = validateStep(
        'ownership',
        withStep('ownership', { ownership: 'Individual' }),
        context,
      )

      expect(result.valid).toBe(true)
    })

    it('requires the second owner’s name and relationship for a joint account', () => {
      const result = validateStep(
        'ownership',
        withStep('ownership', { ownership: 'Joint' }),
        context,
      )

      expect(Object.keys(result.errors).sort()).toEqual([
        'jointOwnerName',
        'jointOwnerRelationship',
      ])
    })

    it('rejects a blank joint owner name', () => {
      const result = validateStep(
        'ownership',
        withStep('ownership', {
          ownership: 'Joint',
          jointOwnerName: '   ',
          jointOwnerRelationship: 'Spouse',
        }),
        context,
      )

      expect(result.errors).toEqual({ jointOwnerName: 'Enter the joint owner’s full name.' })
    })

    it('accepts a complete joint account', () => {
      const result = validateStep(
        'ownership',
        withStep('ownership', {
          ownership: 'Joint',
          jointOwnerName: 'Sam Thompson',
          jointOwnerRelationship: 'Spouse',
        }),
        context,
      )

      expect(result.valid).toBe(true)
    })
  })

  describe('disclosures', () => {
    it.each(['accountAgreement', 'feeSchedule', 'privacyNotice'] as const)(
      'requires %s to be acknowledged',
      (field) => {
        const result = validateStep(
          'disclosures',
          withStep('disclosures', { [field]: false }),
          context,
        )

        expect(Object.keys(result.errors)).toEqual([field])
      },
    )
  })

  describe('funding', () => {
    it('requires an opening deposit', () => {
      const result = validateStep('funding', withStep('funding', { openingDeposit: null }), context)

      expect(result.errors.openingDeposit).toBe('Enter the opening deposit amount.')
    })

    it.each([
      ['Checking', 25],
      ['Savings', 50],
      ['CD', 500],
    ] as const)('enforces the %s minimum of $%i', (productType, minimum) => {
      const atMinimum = validWizardData()
      atMinimum.product = {
        productType,
        termMonths: productType === 'CD' ? 12 : null,
        nickname: '',
      }
      atMinimum.funding.openingDeposit = minimum

      const belowMinimum = structuredClone(atMinimum)
      belowMinimum.funding.openingDeposit = minimum - 0.01

      expect(validateStep('funding', atMinimum, context).valid).toBe(true)
      expect(validateStep('funding', belowMinimum, context).errors.openingDeposit).toContain(
        `$${minimum}.00`,
      )
    })

    it('re-evaluates the deposit when the product changes', () => {
      const data = validWizardData()
      data.funding.openingDeposit = 100
      expect(validateStep('funding', data, context).valid).toBe(true)

      data.product = { productType: 'CD', termMonths: 12, nickname: '' }
      expect(validateStep('funding', data, context).valid).toBe(false)
    })

    it('rejects fractions of a cent and deposits over the branch limit', () => {
      const fractional = validateStep(
        'funding',
        withStep('funding', { openingDeposit: 100.005 }),
        context,
      )
      const tooLarge = validateStep(
        'funding',
        withStep('funding', { openingDeposit: 250_000.01 }),
        context,
      )

      expect(fractional.errors.openingDeposit).toContain('two decimal places')
      expect(tooLarge.errors.openingDeposit).toContain('cannot exceed')
    })

    it('needs no account for a cash deposit', () => {
      const result = validateStep(
        'funding',
        withStep('funding', { fundingSource: 'Cash', fundingAccountId: null }),
        context,
      )

      expect(result.valid).toBe(true)
    })

    it('requires a source account for a transfer', () => {
      const result = validateStep(
        'funding',
        withStep('funding', { fundingSource: 'Transfer', fundingAccountId: null }),
        context,
      )

      expect(result.errors).toEqual({ fundingAccountId: 'Select the account to transfer from.' })
    })

    it('rejects a transfer from an account the customer cannot use', () => {
      const result = validateStep(
        'funding',
        withStep('funding', { fundingSource: 'Transfer', fundingAccountId: 999 }),
        context,
      )

      expect(result.errors.fundingAccountId).toContain('active checking or savings')
    })

    it('rejects a transfer larger than the source balance', () => {
      const result = validateStep(
        'funding',
        withStep('funding', {
          openingDeposit: checking.balance + 0.01,
          fundingSource: 'Transfer',
          fundingAccountId: checking.id,
        }),
        context,
      )

      expect(result.errors.fundingAccountId).toContain('does not cover the opening deposit')
    })

    it('accepts a transfer of exactly the source balance', () => {
      const result = validateStep(
        'funding',
        withStep('funding', {
          openingDeposit: checking.balance,
          fundingSource: 'Transfer',
          fundingAccountId: checking.id,
        }),
        context,
      )

      expect(result.valid).toBe(true)
    })
  })
})

describe('validateAll', () => {
  it('is valid when every step is valid', () => {
    const result = validateAll(validWizardData(), context)

    expect(result.valid).toBe(true)
    expect(result.firstInvalidStep).toBeNull()
  })

  it('names the first step that needs attention', () => {
    const data = validWizardData()
    data.disclosures.privacyNotice = false
    data.funding.openingDeposit = null

    const result = validateAll(data, context)

    expect(result.valid).toBe(false)
    expect(result.firstInvalidStep).toBe('disclosures')
    expect(result.steps.product.valid).toBe(true)
    expect(result.steps.funding.valid).toBe(false)
  })
})

describe('toOpenAccountRequest', () => {
  it('maps a complete application to the API request', () => {
    expect(toOpenAccountRequest(validWizardData())).toEqual({
      productType: 'Savings',
      termMonths: null,
      nickname: 'Emergency Fund',
      identity: {
        governmentIdVerified: true,
        addressVerified: true,
        ofacCheckPassed: true,
        idType: 'DriversLicense',
        idLast4: '4821',
      },
      ownership: 'Individual',
      jointOwnerName: null,
      jointOwnerRelationship: null,
      disclosures: { accountAgreement: true, feeSchedule: true, privacyNotice: true },
      openingDeposit: 500,
      fundingSource: 'Cash',
      fundingAccountId: null,
    })
  })

  it('drops values left over from options the banker moved away from', () => {
    const data = validWizardData()
    // Started as a joint CD funded by transfer, then switched every choice back.
    data.product.termMonths = 12
    data.ownership.jointOwnerName = 'Sam Thompson'
    data.ownership.jointOwnerRelationship = 'Spouse'
    data.funding.fundingAccountId = checking.id

    const request = toOpenAccountRequest(data)

    expect(request.termMonths).toBeNull()
    expect(request.jointOwnerName).toBeNull()
    expect(request.jointOwnerRelationship).toBeNull()
    expect(request.fundingAccountId).toBeNull()
  })

  it('sends a blank nickname as null and trims text fields', () => {
    const data = validWizardData()
    data.product.nickname = '   '
    data.identity.idLast4 = ' 4821 '

    const request = toOpenAccountRequest(data)

    expect(request.nickname).toBeNull()
    expect(request.identity.idLast4).toBe('4821')
  })

  it('refuses to build a request from an incomplete application', () => {
    expect(() => toOpenAccountRequest(createEmptyWizardData())).toThrow('incomplete')
  })

  it('round-trips through wizardDataFromRequest', () => {
    const request = toOpenAccountRequest(validWizardData())

    expect(toOpenAccountRequest(wizardDataFromRequest(request))).toEqual(request)
  })
})

describe('wizardDataFromRequest', () => {
  it('turns unknown or missing values into blanks rather than trusting them', () => {
    const data = wizardDataFromRequest({
      productType: 'MoneyMarket',
      openingDeposit: 'lots',
    } as never)

    expect(data.product.productType).toBeNull()
    expect(data.funding.openingDeposit).toBeNull()
    expect(validateAll(data, context).valid).toBe(false)
  })
})

describe('server field mapping', () => {
  it('prefixes nested sections the way the API reports them', () => {
    expect(serverFieldName('identity', 'idLast4')).toBe('identity.idLast4')
    expect(serverFieldName('disclosures', 'feeSchedule')).toBe('disclosures.feeSchedule')
    expect(serverFieldName('funding', 'openingDeposit')).toBe('openingDeposit')
  })

  it('routes a server error back to the step that owns the field', () => {
    expect(stepForServerField('termMonths')).toBe('product')
    expect(stepForServerField('identity.idLast4')).toBe('identity')
    expect(stepForServerField('jointOwnerName')).toBe('ownership')
    expect(stepForServerField('disclosures.privacyNotice')).toBe('disclosures')
    expect(stepForServerField('fundingAccountId')).toBe('funding')
    expect(stepForServerField('somethingElse')).toBeNull()
  })
})
