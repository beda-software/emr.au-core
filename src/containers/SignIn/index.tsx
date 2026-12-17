import { t, Trans } from '@lingui/macro';
import { Button, Input, Tooltip } from 'antd';

import { Select } from '@beda.software/emr/components';

import logo from 'src/images/logo.svg';
import { authProvidersConfig, AuthProvider, type SharedCredentials } from 'src/services/auth';

import { SignInProps, useSignIn } from './hooks';
import s from './SignIn.module.scss';
import { S } from './SignIn.styles';

interface SharedCredentialsProps {
    sharedCredentials: SharedCredentials;
}

function SharedCredentials(props: SharedCredentialsProps) {
    const { sharedCredentials } = props;

    return (
        <S.CredentialsWrapper>
            <S.CredentialsBlock>
                <S.CredentialsList>
                    {sharedCredentials.accountDetails.map((accountDetails) => {
                        return (
                            <S.CredentialsBlock key={accountDetails.login}>
                                <S.CredentialsBlock>
                                    <S.CredentialLabel>{t`Username`}</S.CredentialLabel>
                                    <Tooltip title={t`${accountDetails.accountDescription}`}>
                                        <S.CredentialName>{accountDetails.login}</S.CredentialName>
                                    </Tooltip>
                                </S.CredentialsBlock>
                                {accountDetails.password ? (
                                    <S.CredentialsBlock>
                                        <S.CredentialLabel>{t`Password`}</S.CredentialLabel>
                                        <span>{accountDetails.password}</span>
                                    </S.CredentialsBlock>
                                ) : null}
                            </S.CredentialsBlock>
                        );
                    })}
                </S.CredentialsList>
            </S.CredentialsBlock>
            {sharedCredentials.commonPassword ? (
                <S.CredentialsBlock>
                    <S.CredentialLabel>{t`Password`}</S.CredentialLabel>
                    <S.CredentialsList>
                        <span>password</span>
                    </S.CredentialsList>
                </S.CredentialsBlock>
            ) : null}
        </S.CredentialsWrapper>
    );
}

interface ProvidersSelectProps {
    provider: AuthProvider;
    onChange: (authProvider: AuthProvider) => void;
}

interface ProviderSelectItem {
    value: AuthProvider;
    label: string;
}

const providerOptions: ProviderSelectItem[] = Object.entries(authProvidersConfig).map(([authProvider, configItem]) => ({
    value: authProvider as AuthProvider,
    label: configItem.client.tabTitle,
}));

function ProvidersSelect({ provider, onChange }: ProvidersSelectProps) {
    return (
        <Select<ProviderSelectItem>
            options={providerOptions}
            value={providerOptions.find((item) => item.value === provider)}
            onChange={(selectedItem) => {
                if (selectedItem && 'value' in selectedItem) {
                    onChange(selectedItem.value);
                }
            }}
        />
    );
}

export function SignIn(props: SignInProps) {
    const { activeAuthProvider, authorize, setAuthProvider, authClientConfig, presavedToken, setPresavedToken } =
        useSignIn(props);
    const showTokenInput = authProvidersConfig[activeAuthProvider].signIn.type === 'presaved-token';

    return (
        <S.Container>
            <S.Form>
                <div className={s.header}>
                    <S.Text>{t`Welcome to`}</S.Text>
                    <img src={logo} alt="" />
                </div>
                <ProvidersSelect provider={activeAuthProvider} onChange={setAuthProvider} />
                <S.Message>
                    <b>
                        <Trans>{authClientConfig.message}</Trans>
                    </b>
                    {authClientConfig.sharedCredentials ? (
                        <SharedCredentials sharedCredentials={authClientConfig.sharedCredentials} />
                    ) : null}
                </S.Message>
                {showTokenInput ? <Input value={presavedToken} onChange={(e) => setPresavedToken(e.target.value)} /> : null}
                <Button
                    type="primary"
                    onClick={authorize}
                    size="large"
                    disabled={showTokenInput && !presavedToken.trim()}
                >
                    {t`Log in`}
                </Button>
            </S.Form>
        </S.Container>
    );
}
